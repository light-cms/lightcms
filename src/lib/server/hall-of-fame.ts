import matter from "gray-matter";

export interface HallOfFameEntry {
  slug: string;
  title: string;
  description: string;
  website: string | null;
  image: string | null;
  imageAlt: string;
  raw: string;
}

const GITHUB_REPO = "light-cms/hall-of-fame";
const GITHUB_BRANCH = "main";

interface CacheEntry {
  data: HallOfFameEntry[];
  expiry: number;
}

let cache: CacheEntry | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function stringValue(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getWebsite(frontmatter: Record<string, unknown>): string | null {
  const website = stringValue(frontmatter.website) ?? stringValue(frontmatter.url);
  if (website === null) {
    return null;
  }

  try {
    const parsed = new URL(website);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }

  return null;
}

function githubHeaders(): HeadersInit {
  const token = process.env.GITHUB_TOKEN ?? process.env.GITHUB_PAT;
  const headers: HeadersInit = { Accept: "application/vnd.github+json" };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

async function fetchGitHub<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/${path}`, {
    headers: githubHeaders(),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`GitHub API failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

async function fetchRawMarkdown(filename: string): Promise<string> {
  const res = await fetch(
    `https://raw.githubusercontent.com/${GITHUB_REPO}/${GITHUB_BRANCH}/${filename}`,
    { cache: "no-store" },
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch ${filename}: ${res.status} ${res.statusText}`);
  }
  return res.text();
}

export async function loadHallOfFameEntries(): Promise<HallOfFameEntry[]> {
  const now = Date.now();
  if (cache && now < cache.expiry) {
    return cache.data;
  }

  const contents = await fetchGitHub<{ name: string; type: string }[]>(
    `contents?ref=${GITHUB_BRANCH}`,
  );

  const mdFiles = contents
    .filter((item) => item.type === "file" && item.name.endsWith(".md"))
    .map((item) => item.name)
    .sort();

  const entries: HallOfFameEntry[] = [];

  await Promise.all(
    mdFiles.map(async (filename) => {
      const slug = filename.replace(/\.md$/, "");
      if (slug.startsWith("_")) {
        return;
      }

      const raw = await fetchRawMarkdown(filename);
      if (raw.length === 0) {
        return;
      }

      let frontmatter: Record<string, unknown>;
      let body: string;
      try {
        const parsed = matter(raw);
        frontmatter = parsed.data;
        body = parsed.content;
      } catch {
        return;
      }

      if (frontmatter.draft === true) {
        return;
      }

      const title = stringValue(frontmatter.title) ?? slug.replaceAll("-", " ");
      const description = stringValue(frontmatter.description) ?? "A site made with LightCMS.";
      const imageMatch = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/.exec(body);

      entries.push({
        slug,
        title,
        description,
        website: getWebsite(frontmatter),
        image: imageMatch?.[2] ?? null,
        imageAlt: imageMatch?.[1] || `${title} website preview`,
        raw,
      });
    }),
  );

  const result = entries.sort((first, second) => first.title.localeCompare(second.title));
  cache = { data: result, expiry: now + CACHE_TTL_MS };
  return result;
}
