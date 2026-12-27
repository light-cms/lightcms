import { describe, expect, it } from "vite-plus/test";
import {
  getMarkdownExtension,
  replaceFilenameInPath,
  resolveSlugFilename,
  stripMarkdownExtension,
  validateSlugFilename,
} from "./slug";

describe("slug filename helpers", () => {
  it("preserves .md, .mdx, and .markdown extensions when resolving slug filenames", () => {
    expect(resolveSlugFilename("new-slug", "old-slug.md")).toBe("new-slug.md");
    expect(resolveSlugFilename("new-slug", "old-slug.mdx")).toBe("new-slug.mdx");
    expect(resolveSlugFilename("new-slug", "old-slug.markdown")).toBe("new-slug.markdown");
    expect(resolveSlugFilename("explicit.mdx", "old-slug.markdown")).toBe("explicit.mdx");
    expect(resolveSlugFilename("  ", "old-slug.markdown")).toBe("old-slug.markdown");
  });

  it("extracts and strips markdown extensions", () => {
    expect(getMarkdownExtension("post.markdown")).toBe(".markdown");
    expect(getMarkdownExtension("post.mdx")).toBe(".mdx");
    expect(getMarkdownExtension("post.txt")).toBe(".md");
    expect(stripMarkdownExtension("post.markdown")).toBe("post");
    expect(stripMarkdownExtension("post.mdx")).toBe("post");
    expect(stripMarkdownExtension("post.md")).toBe("post");
  });

  it("replaces only the filename segment in a path", () => {
    expect(replaceFilenameInPath("content/posts/old.markdown", "new.markdown")).toBe(
      "content/posts/new.markdown",
    );
    expect(replaceFilenameInPath("old.md", "new.md")).toBe("new.md");
  });

  it("validates slug values against slashes and leading dots", () => {
    expect(validateSlugFilename("my-post")).toBeNull();
    expect(validateSlugFilename("_index")).toBeNull();
    expect(validateSlugFilename("sub/dir")).toBe("Slug cannot contain slashes.");
    expect(validateSlugFilename("..")).toBe("Slug cannot start with a dot.");
    expect(validateSlugFilename(".hidden")).toBe("Slug cannot start with a dot.");
  });
});
