import { describe, expect, it } from "vite-plus/test";
import {
  type FrontmatterRow,
  getFrontmatterPreviewImageValue,
  getPreviewImageRowValue,
  PREVIEW_IMAGE_KEY,
  resolvePreviewImageCandidates,
  resolvePreviewImageSrc,
  upsertFrontmatterImageRow,
} from "./frontmatter.types";

describe("preview image frontmatter helpers", () => {
  it("uses image as the standardized preview image key", () => {
    expect(PREVIEW_IMAGE_KEY).toBe("image");
  });

  it("accepts https, http, data:image, and root-relative paths while rejecting unsafe values", () => {
    expect(resolvePreviewImageSrc("https://cdn.example.com/cover.webp")).toBe(
      "https://cdn.example.com/cover.webp",
    );
    expect(resolvePreviewImageSrc("  /images/cover.webp  ")).toBe("/images/cover.webp");
    expect(resolvePreviewImageSrc("data:image/webp;base64,UklGRg==")).toBe(
      "data:image/webp;base64,UklGRg==",
    );

    expect(resolvePreviewImageSrc("")).toBeNull();
    expect(resolvePreviewImageSrc("   ")).toBeNull();
    expect(resolvePreviewImageSrc("//evil.example/a.png")).toBeNull();
    expect(resolvePreviewImageSrc("javascript:alert(1)")).toBeNull();
    expect(resolvePreviewImageSrc("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(resolvePreviewImageSrc("cover.webp")).toBeNull();
    expect(resolvePreviewImageSrc(null)).toBeNull();
  });

  it("resolves repository-relative paths via raw.githack.com when repo context is provided", () => {
    expect(
      resolvePreviewImageCandidates("/images/cover.webp", {
        repository: "owner/repo",
        branch: "main",
      }),
    ).toEqual([
      "https://raw.githack.com/owner/repo/main/static/images/cover.webp",
      "https://raw.githack.com/owner/repo/main/public/images/cover.webp",
      "https://raw.githack.com/owner/repo/main/images/cover.webp",
    ]);

    expect(
      resolvePreviewImageCandidates("/static/images/hero%20banner.webp", {
        repository: "owner/repo",
        branch: "feature/media",
      }),
    ).toEqual([
      "https://raw.githack.com/owner/repo/feature/media/static/images/hero%20banner.webp",
    ]);

    expect(
      resolvePreviewImageCandidates("./cover.webp", {
        repository: "owner/repo",
        branch: "main",
        entryPath: "content/posts/my-post/index.md",
      }),
    ).toEqual(["https://raw.githack.com/owner/repo/main/content/posts/my-post/cover.webp"]);

    expect(
      resolvePreviewImageCandidates("../../../escape.png", {
        repository: "owner/repo",
        branch: "main",
        entryPath: "posts/hello.md",
      }),
    ).toEqual([]);
  });

  it("reads the image row and frontmatter record case-insensitively", () => {
    const rows: FrontmatterRow[] = [
      { id: "1", key: "title", type: "string", value: "Hello" },
      { id: "2", key: "Image", type: "string", value: "/og-image.png" },
    ];

    expect(getPreviewImageRowValue(rows)).toBe("/og-image.png");
    expect(
      getPreviewImageRowValue([{ id: "1", key: "title", type: "string", value: "Hello" }]),
    ).toBe("");

    expect(
      getFrontmatterPreviewImageValue({
        title: "Hello",
        Image: "/og-image.png",
      }),
    ).toBe("/og-image.png");
    expect(getFrontmatterPreviewImageValue({ title: "Hello" })).toBe("");
    expect(getFrontmatterPreviewImageValue(undefined)).toBe("");
  });

  it("inserts, updates, and removes the image frontmatter row cleanly", () => {
    const initial: FrontmatterRow[] = [{ id: "1", key: "title", type: "string", value: "Post" }];

    const inserted = upsertFrontmatterImageRow(initial, "https://example.com/cover.webp");
    expect(inserted).toHaveLength(2);
    expect(inserted[1]).toMatchObject({
      key: PREVIEW_IMAGE_KEY,
      type: "string",
      value: "https://example.com/cover.webp",
    });

    const updated = upsertFrontmatterImageRow(inserted, "/images/new-cover.webp");
    expect(updated).toHaveLength(2);
    expect(updated[1]?.value).toBe("/images/new-cover.webp");

    const cleared = upsertFrontmatterImageRow(updated, "   ");
    expect(cleared).toHaveLength(1);
    expect(cleared[0]?.key).toBe("title");
  });
});
