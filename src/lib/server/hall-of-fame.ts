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

export async function loadHallOfFameEntries(): Promise<HallOfFameEntry[]> {
  const modules = import.meta.glob<string>("../../routes/hall-of-fame/src/**/*.md", {
    query: "?raw",
    import: "default",
    eager: true,
  });

  const entries: HallOfFameEntry[] = [];

  for (const [path, raw] of Object.entries(modules)) {
    const filename = path.split("/").pop() ?? "";
    const slug = filename.replace(/\.md$/, "");
    if (slug.startsWith("_") || raw.length === 0) {
      continue;
    }

    let frontmatter: Record<string, unknown>;
    let body: string;
    try {
      const parsed = matter(raw);
      frontmatter = parsed.data;
      body = parsed.content;
    } catch {
      continue;
    }

    if (frontmatter.draft === true) {
      continue;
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
  }

  return entries.sort((first, second) => first.title.localeCompare(second.title));
}
