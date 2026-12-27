import {
  isGitHubStatus,
  isNotFoundError,
  RepositoryFileExistsError,
  wrapGitHubError,
} from "./errors";
import { assertRepositoryPath, encodeContent, parseRepository } from "./helpers";
import { getFileContent } from "./read";
import type { GitHubClient, Repository } from "./types";

async function createOrUpdateContents(
  path: string,
  content: string | Uint8Array,
  message: string,
  client: GitHubClient,
  repository: Repository,
  branch: string | undefined,
  sha: string | undefined,
) {
  const { owner, repo } = parseRepository(repository);
  return client.rest.repos.createOrUpdateFileContents({
    owner,
    repo,
    path,
    message,
    content: encodeContent(content),
    ...(branch ? { branch } : {}),
    ...(sha ? { sha } : {}),
  });
}

/**
 * Internal helper to attempt creation with a branch, falling back to default branch if needed.
 */
function toWriteResult(
  path: string,
  response: Awaited<ReturnType<GitHubClient["rest"]["repos"]["createOrUpdateFileContents"]>>,
  usedDefaultBranch: boolean,
) {
  return {
    commitSha: response.data.commit.sha ?? "",
    path: response.data.content?.path ?? path,
    usedDefaultBranch,
  };
}

async function getExistingSha(
  path: string,
  client: GitHubClient,
  repository: Repository,
  branch: string | undefined,
): Promise<string | undefined> {
  try {
    return (await getFileContent(path, client, repository, branch)).sha;
  } catch (error) {
    if (isNotFoundError(error)) return undefined;
    throw error;
  }
}

async function createOrUpdateWithBranchFallback(
  path: string,
  content: string | Uint8Array,
  message: string,
  client: GitHubClient,
  repository: Repository,
  branch: string | undefined,
  existingSha: string | undefined,
) {
  try {
    const response = await createOrUpdateContents(
      path,
      content,
      message,
      client,
      repository,
      branch,
      existingSha,
    );
    return toWriteResult(path, response, !branch);
  } catch (error) {
    if (isGitHubStatus(error, 409)) {
      try {
        const latestSha = await getExistingSha(path, client, repository, branch);
        const response = await createOrUpdateContents(
          path,
          content,
          message,
          client,
          repository,
          branch,
          latestSha,
        );
        return toWriteResult(path, response, !branch);
      } catch (retryError) {
        wrapGitHubError(`create or update file: ${path}`, retryError);
      }
    }

    if (branch && (isGitHubStatus(error, 404) || isGitHubStatus(error, 422))) {
      const defaultBranchSha = await getExistingSha(path, client, repository, undefined);
      const response = await createOrUpdateContents(
        path,
        content,
        message,
        client,
        repository,
        undefined,
        defaultBranchSha,
      );
      return toWriteResult(path, response, true);
    }
    wrapGitHubError(`create or update file: ${path}`, error);
  }
}

/**
 * Creates a new file or updates an existing one. If the file exists, its SHA is used to avoid conflicts.
 */
export async function createOrUpdateFile(
  path: string,
  content: string | Uint8Array,
  message: string,
  client: GitHubClient,
  repository: Repository,
  branch?: string,
) {
  const normalizedPath = path.replace(/^\/+/, "");
  assertRepositoryPath(normalizedPath);
  let sha: string | undefined;
  try {
    sha = (await getFileContent(normalizedPath, client, repository, branch)).sha;
  } catch (error) {
    if (!isNotFoundError(error)) throw error;
    // File does not exist, so sha remains undefined.
  }
  return createOrUpdateWithBranchFallback(
    normalizedPath,
    content,
    message,
    client,
    repository,
    branch,
    sha,
  );
}

/**
 * Creates a new file. Throws `RepositoryFileExistsError` if the file already exists.
 */
export async function createFile(
  path: string,
  content: string | Uint8Array,
  message: string,
  client: GitHubClient,
  repository: Repository,
  branch?: string,
) {
  const normalizedPath = path.replace(/^\/+/, "");
  assertRepositoryPath(normalizedPath);
  // Ensure the file does not already exist.
  try {
    await getFileContent(normalizedPath, client, repository, branch);
    throw new RepositoryFileExistsError(`File "${normalizedPath}" already exists.`);
  } catch (error) {
    if (error instanceof RepositoryFileExistsError) throw error;
    if (!isNotFoundError(error)) throw error;
    // File does not exist, proceed.
  }
  return createOrUpdateWithBranchFallback(
    normalizedPath,
    content,
    message,
    client,
    repository,
    branch,
    undefined,
  );
}

/**
 * Deletes a file.
 */
export async function deleteFile(
  path: string,
  message: string,
  client: GitHubClient,
  repository: Repository,
  branch?: string,
) {
  const normalizedPath = path.replace(/^\/+/, "");
  assertRepositoryPath(normalizedPath);
  const { owner, repo } = parseRepository(repository);
  const { sha } = await getFileContent(normalizedPath, client, repository, branch);
  try {
    await client.rest.repos.deleteFile({
      owner,
      repo,
      path: normalizedPath,
      message,
      sha,
      ...(branch ? { branch } : {}),
    });
  } catch (error) {
    wrapGitHubError(`delete file: ${normalizedPath}`, error);
  }
}

/**
 * Writes content to a new path and removes the previous path, rolling back if removal fails.
 */
export async function replaceFile(
  fromPath: string,
  toPath: string,
  content: string | Uint8Array,
  message: string,
  client: GitHubClient,
  repository: Repository,
  branch?: string,
  messages?: { deleteMessage?: string; rollbackMessage?: string },
) {
  const normalizedFrom = fromPath.replace(/^\/+/, "");
  const normalizedTo = toPath.replace(/^\/+/, "");
  assertRepositoryPath(normalizedFrom);
  assertRepositoryPath(normalizedTo);

  if (normalizedFrom === normalizedTo) {
    return createOrUpdateFile(normalizedTo, content, message, client, repository, branch);
  }

  const deleteMessage =
    messages?.deleteMessage ?? `Remove ${normalizedFrom} after moving to ${normalizedTo}`;
  const rollbackMessage = messages?.rollbackMessage ?? `Rollback moved file at ${normalizedTo}`;

  const result = await createFile(normalizedTo, content, message, client, repository, branch);

  try {
    await deleteFile(normalizedFrom, deleteMessage, client, repository, branch);
  } catch (cause) {
    try {
      await deleteFile(normalizedTo, rollbackMessage, client, repository, branch);
    } catch (rollbackCause) {
      throw new AggregateError(
        [cause, rollbackCause],
        `The file move from ${normalizedFrom} to ${normalizedTo} could not be completed.`,
      );
    }
    throw cause;
  }

  return result;
}

/**
 * Moves a file from source path to destination path.
 */
export async function moveFile(
  fromPath: string,
  toPath: string,
  message: string,
  client: GitHubClient,
  repository: Repository,
  branch?: string,
) {
  const normalizedFrom = fromPath.replace(/^\/+/, "");
  const normalizedTo = toPath.replace(/^\/+/, "");
  assertRepositoryPath(normalizedFrom);
  assertRepositoryPath(normalizedTo);

  if (normalizedFrom === normalizedTo) {
    return;
  }

  const source = await getFileContent(normalizedFrom, client, repository, branch);
  return replaceFile(
    normalizedFrom,
    normalizedTo,
    source.content,
    message,
    client,
    repository,
    branch,
  );
}
