export const MARKDOWN_FILE_EXTENSIONS = [".md", ".mdx", ".markdown"] as const;

export function generateDefaultSlug(): string {
  return Math.floor(Date.now() / 1000).toString();
}

export function getMarkdownExtension(filename: string): string {
  const lower = filename.trim().toLowerCase();
  for (const ext of MARKDOWN_FILE_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return filename.trim().slice(filename.trim().length - ext.length);
    }
  }
  return ".md";
}

export function stripMarkdownExtension(filename: string): string {
  const trimmed = filename.trim();
  const lower = trimmed.toLowerCase();
  for (const ext of MARKDOWN_FILE_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return trimmed.slice(0, trimmed.length - ext.length);
    }
  }
  return trimmed;
}

export function validateSlugFilename(slugValue: unknown): string | null {
  if (typeof slugValue !== "string") {
    return null;
  }
  const clean = slugValue.trim();
  if (clean.length === 0) {
    return null;
  }
  if (clean.includes("/") || clean.includes("\\")) {
    return "Slug cannot contain slashes.";
  }
  if (clean.startsWith(".")) {
    return "Slug cannot start with a dot.";
  }
  return null;
}

export function resolveSlugFilename(slugValue: unknown, fallbackFilename: string): string {
  if (typeof slugValue !== "string") {
    return fallbackFilename;
  }
  const clean = slugValue.trim();
  if (clean.length === 0) {
    return fallbackFilename;
  }
  const lower = clean.toLowerCase();
  if (MARKDOWN_FILE_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return clean;
  }
  return `${clean}${getMarkdownExtension(fallbackFilename)}`;
}

export function replaceFilenameInPath(filePath: string, nextFilename: string): string {
  const lastSlashIndex = filePath.lastIndexOf("/");
  if (lastSlashIndex === -1) {
    return nextFilename;
  }
  return `${filePath.slice(0, lastSlashIndex + 1)}${nextFilename}`;
}
