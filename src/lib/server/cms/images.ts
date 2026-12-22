import {
  createFile,
  getDefaultBranch,
  listDir,
  RepositoryFileExistsError,
} from "#lib/server/github";
import { buildRawGithackUrl, RAW_GITHACK_ORIGIN } from "#lib/utils/raw-githack";
import { type CmsContext, resolveRepository } from "./types";

export const REPO_IMAGE_DIRECTORY = "static/images";
export { buildRawGithackUrl, RAW_GITHACK_ORIGIN };

const MAX_UPLOAD_ATTEMPTS = 4;
const MAX_STEM_LENGTH = 100;

const IMAGE_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
  ".avif",
  ".ico",
  ".bmp",
  ".tiff",
  ".tif",
]);

const MIME_TO_EXTENSION: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "image/avif": ".avif",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
  "image/bmp": ".bmp",
  "image/tiff": ".tiff",
};

export interface RepoImageInput {
  name: string;
  type: string;
  bytes: Uint8Array;
}

export interface UploadedRepoImage {
  path: string;
  url: string;
  branch: string;
  commitSha: string;
}

function getLowerExtension(filename: string): string {
  const baseName = filename.split(/[/\\]/).pop() ?? "";
  const dotIndex = baseName.lastIndexOf(".");
  if (dotIndex <= 0) {
    return "";
  }
  return baseName.slice(dotIndex).toLowerCase();
}

/**
 * Checks whether a file is an image based on its MIME type or filename extension.
 */
export function isImageFile(file: { name?: string; type?: string }): boolean {
  const mime = file.type?.trim().toLowerCase() ?? "";
  if (mime.startsWith("image/")) {
    return true;
  }
  const ext = getLowerExtension(file.name ?? "");
  return IMAGE_EXTENSIONS.has(ext);
}

function inferImageExtension(mimeType?: string): string {
  const normalizedMime = mimeType?.trim().toLowerCase() ?? "";
  const mapped = MIME_TO_EXTENSION[normalizedMime];
  if (mapped) {
    return mapped;
  }
  if (normalizedMime.startsWith("image/")) {
    return ".png";
  }
  return "";
}

/**
 * Sanitizes an uploaded image filename into a URL-safe stem and lowercase extension.
 */
export function sanitizeImageFilename(
  originalName: string,
  mimeType?: string,
): { stem: string; extension: string } {
  const baseName = (originalName.split(/[/\\]/).pop() ?? "").trim();
  const dotIndex = baseName.lastIndexOf(".");

  let rawStem = baseName;
  let extension = "";
  if (dotIndex > 0) {
    const candidateExt = baseName.slice(dotIndex).toLowerCase();
    if (/^\.[a-z0-9]{1,10}$/.test(candidateExt)) {
      rawStem = baseName.slice(0, dotIndex);
      extension = candidateExt;
    }
  }

  if (!extension) {
    extension = inferImageExtension(mimeType);
  }

  const cleanedStem = rawStem
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_STEM_LENGTH);

  let stem = cleanedStem;
  if (stem.length === 0) {
    stem = "image";
  }

  return {
    stem,
    extension,
  };
}

/**
 * Resolves the branch name used to preview repository assets via raw.githack.com.
 */
export async function resolvePreviewBranch(
  ctx: CmsContext,
  selectionBranch?: string | null,
): Promise<string> {
  const explicit = selectionBranch?.trim();
  if (explicit && explicit.length > 0) {
    return explicit;
  }
  const ctxBranch = ctx.branch?.trim();
  if (ctxBranch && ctxBranch.length > 0) {
    return ctxBranch;
  }

  const clientWithRepos = ctx.client as { rest?: { repos?: { get?: unknown } } } | undefined;
  if (typeof clientWithRepos?.rest?.repos?.get !== "function") {
    return "main";
  }

  try {
    return await getDefaultBranch(ctx.client, resolveRepository(ctx));
  } catch {
    return "main";
  }
}

function generateRandomHexSuffix(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Chooses a non-colliding filename against existing directory entries, adding a short hex suffix on collision.
 */
export function pickUniqueImageFilename(
  stem: string,
  extension: string,
  existingLowerNames: ReadonlySet<string>,
  generateSuffix: () => string = generateRandomHexSuffix,
): string {
  const baseCandidate = `${stem}${extension}`;
  if (!existingLowerNames.has(baseCandidate.toLowerCase())) {
    return baseCandidate;
  }

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const candidate = `${stem}-${generateSuffix()}${extension}`;
    if (!existingLowerNames.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return `${stem}-${Date.now().toString(36)}${extension}`;
}

/**
 * Uploads an image into `static/images` in the selected repository and returns its raw.githack.com proxy URL.
 */
export async function uploadRepoImage(
  file: RepoImageInput,
  ctx: CmsContext,
): Promise<UploadedRepoImage> {
  const repo = resolveRepository(ctx);
  const requestedBranch = ctx.branch?.trim();
  let targetBranch: string;
  if (requestedBranch && requestedBranch.length > 0) {
    targetBranch = requestedBranch;
  } else {
    targetBranch = await getDefaultBranch(ctx.client, repo);
  }

  const existingEntries = await listDir(REPO_IMAGE_DIRECTORY, ctx.client, repo, targetBranch);
  const existingLowerNames = new Set(existingEntries.map((entry) => entry.name.toLowerCase()));
  const { stem, extension } = sanitizeImageFilename(file.name, file.type);

  for (let attempt = 0; attempt < MAX_UPLOAD_ATTEMPTS; attempt += 1) {
    const filename = pickUniqueImageFilename(stem, extension, existingLowerNames);
    const targetPath = `${REPO_IMAGE_DIRECTORY}/${filename}`;

    try {
      const result = await createFile(
        targetPath,
        file.bytes,
        `Upload image ${filename}`,
        ctx.client,
        repo,
        targetBranch,
      );

      let actualBranch = targetBranch;
      if (result.usedDefaultBranch && requestedBranch) {
        actualBranch = await getDefaultBranch(ctx.client, repo);
      }

      return {
        path: result.path,
        url: buildRawGithackUrl(repo, actualBranch, result.path),
        branch: actualBranch,
        commitSha: result.commitSha,
      };
    } catch (error) {
      if (error instanceof RepositoryFileExistsError && attempt < MAX_UPLOAD_ATTEMPTS - 1) {
        existingLowerNames.add(filename.toLowerCase());
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not find an available filename in static/images.");
}
