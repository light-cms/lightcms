export const RAW_GITHACK_ORIGIN = "https://raw.githack.com";

export interface ParsedRepositorySlug {
  owner: string;
  repo: string;
}

/**
 * Parses an `"owner/repo"` slug into validated owner and repository segments.
 */
export function parseRepositorySlug(repository: string): ParsedRepositorySlug | null {
  const parts = repository.trim().split("/");
  if (parts.length !== 2) {
    return null;
  }
  const [owner, repo] = parts;
  if (!owner || !repo) {
    return null;
  }
  return { owner, repo };
}

function encodePathSegments(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Builds the raw.githack.com proxy URL for a file committed to a GitHub repository.
 */
export function buildRawGithackUrl(repository: string, branch: string, filePath: string): string {
  const parsed = parseRepositorySlug(repository);
  if (!parsed) {
    throw new Error(`Invalid repository format "${repository}" — expected "owner/repo".`);
  }
  const encodedBranch = encodePathSegments(branch);
  const encodedPath = encodePathSegments(filePath);
  return `${RAW_GITHACK_ORIGIN}/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/${encodedBranch}/${encodedPath}`;
}
