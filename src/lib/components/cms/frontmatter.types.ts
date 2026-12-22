import { buildRawGithackUrl, parseRepositorySlug } from "#lib/utils/raw-githack";

export type FrontmatterType = "string" | "number" | "boolean" | "array" | "complex value";

export interface FrontmatterRow {
  id: string;
  key: string;
  type: FrontmatterType;
  value: unknown;
  rawComplexText?: string;
}

export const DEFAULT_FRONTMATTER_KEYS = [
  "title",
  "description",
  "date",
  "draft",
  "keywords",
  "tags",
  "isCJKLanguage",
  "headless",
] as const;

export type DefaultFrontmatterKey = (typeof DEFAULT_FRONTMATTER_KEYS)[number];

const DEFAULT_FRONTMATTER_KEY_SET = new Set<string>(
  DEFAULT_FRONTMATTER_KEYS.map((key) => key.toLowerCase()),
);

export const DEFAULT_FRONTMATTER_FIELD_TYPES: Record<string, FrontmatterType> = {
  title: "string",
  description: "string",
  date: "string",
  draft: "boolean",
  keywords: "array",
  tags: "array",
  iscjklanguage: "boolean",
  headless: "boolean",
};

export const DEFAULT_FRONTMATTER_FIELD_LABELS: Record<string, string> = {
  title: "Title",
  description: "Description",
  date: "Date",
  draft: "Draft",
  keywords: "Keywords",
  tags: "Tags",
  iscjklanguage: "CJK Language",
  headless: "Headless",
};

export function createDefaultFrontMatter(): Record<string, unknown> {
  return {
    title: "",
    description: "",
    date: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    draft: false,
    keywords: [],
    tags: [],
    isCJKLanguage: false,
    headless: false,
  };
}

export function inferFrontmatterType(val: unknown): FrontmatterType {
  if (typeof val === "boolean") {
    return "boolean";
  }
  if (typeof val === "number") {
    return "number";
  }
  if (Array.isArray(val)) {
    return "array";
  }
  if (typeof val === "object" && val !== null && !(val instanceof Date)) {
    return "complex value";
  }
  return "string";
}

function isEmptyFrontmatterValue(val: unknown): boolean {
  if (val === null || val === undefined) {
    return true;
  }
  if (typeof val === "string" && val.trim().length === 0) {
    return true;
  }
  if (Array.isArray(val) && val.length === 0) {
    return true;
  }
  if (typeof val === "object" && !Array.isArray(val) && Object.keys(val).length === 0) {
    return true;
  }
  return false;
}

export function frontmatterRecordToRows(
  data: Record<string, unknown>,
  allowedKeys?: readonly string[],
): FrontmatterRow[] {
  const rows: FrontmatterRow[] = [];
  const allowedSet =
    allowedKeys !== undefined ? new Set(allowedKeys.map((key) => key.trim().toLowerCase())) : null;

  for (const [key, rawVal] of Object.entries(data)) {
    const normalizedKey = key.trim().toLowerCase();
    if (normalizedKey.length === 0) {
      continue;
    }
    if (allowedSet !== null && !allowedSet.has(normalizedKey)) {
      continue;
    }

    const isDefaultKey = DEFAULT_FRONTMATTER_KEY_SET.has(normalizedKey);
    if (!isDefaultKey && isEmptyFrontmatterValue(rawVal)) {
      continue;
    }

    let type: FrontmatterType;
    let val: unknown = rawVal;
    let rawComplexText: string | undefined;

    if (isDefaultKey) {
      const defaultType = DEFAULT_FRONTMATTER_FIELD_TYPES[normalizedKey];
      if (defaultType === "boolean" && typeof rawVal !== "boolean") {
        type = "boolean";
        if (typeof rawVal === "string") {
          val = rawVal.trim().toLowerCase() === "true";
        } else {
          val = false;
        }
      } else if (defaultType === "array" && !Array.isArray(rawVal)) {
        type = "array";
        if (typeof rawVal === "string" && rawVal.trim().length > 0) {
          val = rawVal
            .split(",")
            .map((item) => item.trim())
            .filter((item) => item.length > 0);
        } else {
          val = [];
        }
      } else if (rawVal === null || rawVal === undefined) {
        type = defaultType;
        if (defaultType === "number") {
          val = 0;
        } else {
          val = "";
        }
      } else {
        type = inferFrontmatterType(rawVal);
      }
    } else {
      type = inferFrontmatterType(rawVal);
    }

    if (type === "string") {
      if (rawVal instanceof Date) {
        val = rawVal.toISOString();
      } else if (rawVal !== undefined && rawVal !== null) {
        val = String(rawVal as string | number | boolean);
      } else {
        val = "";
      }
    } else if (type === "number") {
      if (typeof rawVal === "number") {
        val = rawVal;
      } else {
        const parsed = Number(rawVal);
        val = Number.isNaN(parsed) ? 0 : parsed;
      }
    } else if (type === "boolean") {
      val = Boolean(val);
    } else if (type === "array") {
      if (Array.isArray(val)) {
        val = val.map((item) => String(item));
      } else {
        val = [];
      }
    } else if (type === "complex value") {
      val = rawVal;
      rawComplexText = JSON.stringify(rawVal, null, 2);
    }

    rows.push({
      id: crypto.randomUUID(),
      key,
      type,
      value: val,
      rawComplexText,
    });
  }

  return rows;
}

export function frontmatterRowsToRecord(rows: FrontmatterRow[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const row of rows) {
    const trimmedKey = row.key.trim();
    if (trimmedKey.length === 0) {
      continue;
    }

    if (row.type === "string") {
      if (typeof row.value === "string") {
        result[trimmedKey] = row.value;
      } else if (row.value !== undefined && row.value !== null) {
        result[trimmedKey] = String(row.value as string | number | boolean);
      } else {
        result[trimmedKey] = "";
      }
    } else if (row.type === "number") {
      const num = Number(row.value);
      result[trimmedKey] = Number.isNaN(num) ? 0 : num;
    } else if (row.type === "boolean") {
      result[trimmedKey] = Boolean(row.value);
    } else if (row.type === "array") {
      if (Array.isArray(row.value)) {
        result[trimmedKey] = row.value;
      } else {
        result[trimmedKey] = [];
      }
    } else if (row.type === "complex value") {
      if (row.rawComplexText !== undefined) {
        try {
          result[trimmedKey] = JSON.parse(row.rawComplexText);
        } catch {
          result[trimmedKey] = row.rawComplexText;
        }
      } else if (row.value !== undefined) {
        result[trimmedKey] = row.value;
      } else {
        result[trimmedKey] = {};
      }
    }
  }

  return result;
}

export const PREVIEW_IMAGE_KEY = "image";

export interface PreviewImageRepoContext {
  repository: string;
  branch?: string | null;
  entryPath?: string | null;
}

function splitUrlSuffix(value: string): { pathPart: string; suffix: string } {
  const queryIndex = value.indexOf("?");
  const hashIndex = value.indexOf("#");
  let splitIndex = -1;
  if (queryIndex !== -1 && hashIndex !== -1) {
    splitIndex = Math.min(queryIndex, hashIndex);
  } else if (queryIndex !== -1) {
    splitIndex = queryIndex;
  } else {
    splitIndex = hashIndex;
  }

  if (splitIndex === -1) {
    return { pathPart: value, suffix: "" };
  }
  return {
    pathPart: value.slice(0, splitIndex),
    suffix: value.slice(splitIndex),
  };
}

function decodeSegmentSafely(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function normalizeRelativeRepoSegments(
  rawSegments: string[],
  baseSegments: string[] = [],
): string[] | null {
  const resolved = [...baseSegments];
  for (const segment of rawSegments) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === "..") {
      if (resolved.length === 0) {
        return null;
      }
      resolved.pop();
      continue;
    }
    resolved.push(decodeSegmentSafely(segment));
  }
  if (resolved.length === 0) {
    return null;
  }
  return resolved;
}

function hasExplicitUriScheme(value: string): boolean {
  const slashIndex = value.indexOf("/");
  const colonIndex = value.indexOf(":");
  if (colonIndex === -1) {
    return false;
  }
  if (slashIndex !== -1 && slashIndex < colonIndex) {
    return false;
  }
  return /^[a-z][a-z0-9+.-]*:/i.test(value);
}

function pushUniqueUrl(
  list: string[],
  seen: Set<string>,
  repository: string,
  branch: string,
  repoPath: string,
  suffix: string,
): void {
  const url = `${buildRawGithackUrl(repository, branch, repoPath)}${suffix}`;
  if (!seen.has(url)) {
    seen.add(url);
    list.push(url);
  }
}

/**
 * Resolves candidate image URLs for a preview image value.
 * Absolute HTTP(S) and `data:image/` URLs return as-is.
 * Relative paths resolve against `raw.githack.com` when a repository and branch are provided.
 */
export function resolvePreviewImageCandidates(
  rawValue: unknown,
  context?: PreviewImageRepoContext,
): string[] {
  if (typeof rawValue !== "string") {
    return [];
  }
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return [];
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    return [trimmed];
  }
  if (lower.startsWith("data:image/")) {
    return [trimmed];
  }
  if (trimmed.startsWith("//") || hasExplicitUriScheme(trimmed)) {
    return [];
  }

  const repoSlug = context?.repository ? parseRepositorySlug(context.repository) : null;
  const branch = context?.branch?.trim() ?? "";

  if (!repoSlug || branch.length === 0) {
    if (trimmed.startsWith("/")) {
      return [trimmed];
    }
    return [];
  }

  const { pathPart, suffix } = splitUrlSuffix(trimmed);
  const repository = `${repoSlug.owner}/${repoSlug.repo}`;
  const candidates: string[] = [];
  const seen = new Set<string>();

  if (pathPart.startsWith("/")) {
    const normalized = normalizeRelativeRepoSegments(pathPart.slice(1).split("/"));
    if (!normalized) {
      return [];
    }
    const repoRelative = normalized.join("/");
    if (repoRelative.startsWith("static/") || repoRelative.startsWith("public/")) {
      pushUniqueUrl(candidates, seen, repository, branch, repoRelative, suffix);
      return candidates;
    }

    pushUniqueUrl(candidates, seen, repository, branch, `static/${repoRelative}`, suffix);
    pushUniqueUrl(candidates, seen, repository, branch, `public/${repoRelative}`, suffix);
    pushUniqueUrl(candidates, seen, repository, branch, repoRelative, suffix);
    return candidates;
  }

  const isExplicitDotRelative = pathPart.startsWith("./") || pathPart.startsWith("../");
  const entryDirSegments = context?.entryPath
    ? context.entryPath
        .split("/")
        .filter((segment) => segment.length > 0)
        .slice(0, -1)
    : [];

  if (entryDirSegments.length > 0 || isExplicitDotRelative) {
    const bundleResolved = normalizeRelativeRepoSegments(pathPart.split("/"), entryDirSegments);
    if (bundleResolved) {
      pushUniqueUrl(candidates, seen, repository, branch, bundleResolved.join("/"), suffix);
    }
  }

  if (!isExplicitDotRelative) {
    const rootNormalized = normalizeRelativeRepoSegments(pathPart.split("/"));
    if (rootNormalized) {
      const repoRelative = rootNormalized.join("/");
      if (repoRelative.startsWith("static/") || repoRelative.startsWith("public/")) {
        pushUniqueUrl(candidates, seen, repository, branch, repoRelative, suffix);
      } else {
        pushUniqueUrl(candidates, seen, repository, branch, `static/${repoRelative}`, suffix);
        pushUniqueUrl(candidates, seen, repository, branch, `public/${repoRelative}`, suffix);
        pushUniqueUrl(candidates, seen, repository, branch, repoRelative, suffix);
      }
    }
  }

  return candidates;
}

export function resolvePreviewImageSrc(
  rawValue: unknown,
  context?: PreviewImageRepoContext,
): string | null {
  const candidates = resolvePreviewImageCandidates(rawValue, context);
  return candidates[0] ?? null;
}

/**
 * Reads the preview image value (`image`, case-insensitive) from a frontmatter record.
 */
export function getFrontmatterPreviewImageValue(
  frontMatter: Record<string, unknown> | null | undefined,
): string {
  if (!frontMatter) {
    return "";
  }
  for (const [key, val] of Object.entries(frontMatter)) {
    if (key.trim().toLowerCase() !== PREVIEW_IMAGE_KEY) {
      continue;
    }
    if (typeof val === "string") {
      return val;
    }
    if (typeof val === "number" || typeof val === "boolean") {
      return String(val);
    }
    return "";
  }
  return "";
}

export function getPreviewImageRowValue(rows: readonly FrontmatterRow[]): string {
  const match = rows.find((row) => row.key.trim().toLowerCase() === PREVIEW_IMAGE_KEY);
  if (!match || match.value === null || match.value === undefined) {
    return "";
  }
  if (typeof match.value === "string") {
    return match.value;
  }
  if (typeof match.value === "number" || typeof match.value === "boolean") {
    return String(match.value);
  }
  return "";
}

/**
 * Updates or inserts the `image` frontmatter row when non-empty, or removes it when cleared.
 */
export function upsertFrontmatterImageRow(
  rows: readonly FrontmatterRow[],
  nextImageValue: string,
): FrontmatterRow[] {
  const trimmed = nextImageValue.trim();
  const matchIndex = rows.findIndex((row) => row.key.trim().toLowerCase() === PREVIEW_IMAGE_KEY);

  if (trimmed.length === 0) {
    if (matchIndex === -1) {
      return [...rows];
    }
    return rows.filter((_, index) => index !== matchIndex);
  }

  if (matchIndex >= 0) {
    return rows.map((row, index) => {
      if (index !== matchIndex) {
        return row;
      }
      return {
        ...row,
        key: PREVIEW_IMAGE_KEY,
        type: "string",
        value: nextImageValue,
        rawComplexText: undefined,
      };
    });
  }

  return [
    ...rows,
    {
      id: crypto.randomUUID(),
      key: PREVIEW_IMAGE_KEY,
      type: "string",
      value: nextImageValue,
    },
  ];
}
