import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { buildEntrySchema, isUnderscoreFile, slugSchema } from "#lib/schemas/entry";
import { collection } from "#lib/server/config";
import type { CmsContext } from "./types";

const { getFileContentMock, createOrUpdateFileMock } = vi.hoisted(() => ({
  getFileContentMock: vi.fn(),
  createOrUpdateFileMock: vi.fn(),
}));

vi.mock("#lib/server/github", () => ({
  createFile: vi.fn(),
  createOrUpdateFile: createOrUpdateFileMock,
  deleteFile: vi.fn(),
  getFileContent: getFileContentMock,
  listDir: vi.fn(),
  moveFile: vi.fn(),
}));

import { getCollectionEntry, updateCollectionEntry } from "./entry";
import {
  assertSlug,
  buildFrontMatter,
  detectFrontMatterFormat,
  parseDocumentFrontMatter,
  parseFrontMatter,
  serializeEntry,
} from "./frontmatter";
import { getRepoFile } from "./tree";

const mockCtx = {
  client: {} as CmsContext["client"],
  repository: "owner/repo",
  branch: "main",
} satisfies CmsContext;

describe("TOML (+++) and YAML (---) frontmatter helpers", () => {
  beforeEach(() => {
    getFileContentMock.mockReset();
    createOrUpdateFileMock.mockReset();
  });

  it("detects +++ TOML and --- YAML delimiters", () => {
    expect(detectFrontMatterFormat('+++\ntitle = "Hugo"\n+++\nBody')).toBe("toml");
    expect(detectFrontMatterFormat('\uFEFF+++\r\ntitle = "Hugo"\r\n+++\r\nBody')).toBe("toml");
    expect(detectFrontMatterFormat("---\ntitle: YAML\n---\nBody")).toBe("yaml");
    expect(detectFrontMatterFormat("# Plain markdown")).toBe("yaml");
  });

  it("parses +++ TOML frontmatter into plain objects with normalized dates and aliases", () => {
    const source = [
      "+++",
      'title = "Hello Hugo"',
      "date = 2026-11-28T10:00:00Z",
      "pubdate = 2026-11-29",
      "draft = false",
      'tags = ["hugo", "toml"]',
      "",
      "[params]",
      'author = "Ada"',
      "+++",
      "Body paragraph",
      "",
    ].join("\n");

    const parsed = parseDocumentFrontMatter(source);
    expect(parsed.format).toBe("toml");
    expect(parsed.body).toBe("Body paragraph\n");
    expect(Object.getPrototypeOf(parsed.frontMatter)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(parsed.frontMatter.params)).toBe(Object.prototype);
    expect(parsed.frontMatter).toEqual({
      title: "Hello Hugo",
      date: "2026-11-28T10:00:00Z",
      pubdate: "2026-11-29",
      publishDate: "2026-11-29",
      draft: false,
      tags: ["hugo", "toml"],
      params: { author: "Ada" },
    });
    expect(parseFrontMatter(source)).toEqual(parsed.frontMatter);
  });

  it("serializes +++ TOML and --- YAML frontmatter according to format", () => {
    const fm = { title: "Hello", draft: true, tags: ["a", "b"] };

    const tomlOutput = serializeEntry(fm, "Body text", "toml");
    expect(tomlOutput.startsWith("+++\n")).toBe(true);
    expect(tomlOutput).toContain('title = "Hello"');
    expect(tomlOutput).toContain("draft = true");
    expect(tomlOutput).toContain("\n+++\nBody text\n");
    expect(parseDocumentFrontMatter(tomlOutput)).toEqual({
      frontMatter: fm,
      body: "Body text\n",
      format: "toml",
    });

    const yamlOutput = serializeEntry(fm, "Body text", "yaml");
    expect(yamlOutput.startsWith("---\n")).toBe(true);
    expect(parseDocumentFrontMatter(yamlOutput)).toEqual({
      frontMatter: fm,
      body: "Body text\n",
      format: "yaml",
    });
  });

  it("loads preexisting +++ files in getRepoFile with frontMatterFormat = toml", async () => {
    getFileContentMock.mockResolvedValue({
      path: "content/posts/hello.md",
      sha: "sha-1",
      content: '+++\ntitle = "Hugo Post"\ndraft = false\n+++\n\nHello world\n',
    });

    const file = await getRepoFile("content/posts/hello.md", mockCtx);
    expect(file.frontMatterFormat).toBe("toml");
    expect(file.frontMatter).toEqual({ title: "Hugo Post", draft: false });
    expect(file.body).toBe("\nHello world\n");
  });

  it("loads and updates preexisting +++ collection entries while preserving +++", async () => {
    getFileContentMock.mockResolvedValue({
      path: "content/posts/my-post.md",
      sha: "sha-2",
      content: '+++\ntitle = "Old Title"\ndraft = true\n+++\nOld body\n',
    });
    createOrUpdateFileMock.mockResolvedValue({ commitSha: "c1", path: "content/posts/my-post.md" });

    const entry = await getCollectionEntry(collection, "my-post", mockCtx);
    expect(entry.frontMatterFormat).toBe("toml");
    expect(entry.frontMatter).toEqual({ title: "Old Title", draft: true });
    expect(entry.body).toBe("Old body\n");

    await updateCollectionEntry(
      collection,
      "my-post",
      "my-post",
      { title: "New Title", draft: false },
      "Updated body",
      mockCtx,
    );

    expect(createOrUpdateFileMock).toHaveBeenCalledTimes(1);
    const writtenContent = createOrUpdateFileMock.mock.calls[0][1] as string;
    expect(writtenContent.startsWith("+++\n")).toBe(true);
    expect(writtenContent).toContain('title = "New Title"');
    expect(writtenContent).toContain("draft = false");
    expect(writtenContent).toContain("\n+++\nUpdated body\n");
  });

  it("keeps --- YAML when updating preexisting --- collection entries", async () => {
    getFileContentMock.mockResolvedValue({
      path: "content/posts/yaml-post.md",
      sha: "sha-3",
      content: "---\ntitle: Old YAML\ndraft: true\n---\nOld body\n",
    });
    createOrUpdateFileMock.mockResolvedValue({
      commitSha: "c2",
      path: "content/posts/yaml-post.md",
    });

    await updateCollectionEntry(
      collection,
      "yaml-post",
      "yaml-post",
      { title: "New YAML", draft: false },
      "Updated body",
      mockCtx,
    );

    const writtenContent = createOrUpdateFileMock.mock.calls[0][1] as string;
    expect(writtenContent.startsWith("---\n")).toBe(true);
  });
});

describe("underscore-prefixed files (_*)", () => {
  beforeEach(() => {
    getFileContentMock.mockReset();
    createOrUpdateFileMock.mockReset();
  });

  it("identifies files whose basename starts with _", () => {
    expect(isUnderscoreFile("_index.md")).toBe(true);
    expect(isUnderscoreFile("content/posts/_index.md")).toBe(true);
    expect(isUnderscoreFile("_index")).toBe(true);
    expect(isUnderscoreFile("my_post.md")).toBe(false);
    expect(isUnderscoreFile("_drafts/post.md")).toBe(false);
    expect(isUnderscoreFile("")).toBe(false);
  });

  it("allows underscore-prefixed slugs in assertSlug and slugSchema", () => {
    expect(() => assertSlug("_index")).not.toThrow();
    expect(slugSchema.parse("_index")).toBe("_index");
    expect(() => assertSlug("../bad")).toThrow();
  });

  it("skips required field checks in buildEntrySchema and buildFrontMatter when skipRequired is true", () => {
    const strictSchema = buildEntrySchema(collection);
    expect(strictSchema.safeParse({ slug: "normal-post", body: "" }).success).toBe(false);

    const relaxedSchema = buildEntrySchema(collection, { skipRequired: true });
    expect(relaxedSchema.safeParse({ slug: "_index", body: "" }).success).toBe(true);

    expect(() => buildFrontMatter(collection, {})).toThrow(/Missing required fields/);
    expect(buildFrontMatter(collection, {}, { skipRequired: true })).toEqual({
      draft: false,
      isCJKLanguage: false,
      headless: false,
    });
  });

  it("updates _index.md collection entries without required title/date/body", async () => {
    getFileContentMock.mockResolvedValue({
      path: "posts/_index.md",
      sha: "sha-idx",
      content: '+++\nsort_by = "date"\n+++\nSection intro\n',
    });
    createOrUpdateFileMock.mockResolvedValue({
      commitSha: "c3",
      path: "posts/_index.md",
    });

    await updateCollectionEntry(
      collection,
      "_index",
      "_index",
      { sort_by: "date" },
      "Updated intro",
      mockCtx,
    );

    const writtenContent = createOrUpdateFileMock.mock.calls[0][1] as string;
    expect(writtenContent.startsWith("+++\n")).toBe(true);
    expect(writtenContent).toContain('sort_by = "date"');
    expect(writtenContent).toContain("\n+++\nUpdated intro\n");
  });
});
