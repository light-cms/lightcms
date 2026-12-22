import { describe, expect, it } from "vite-plus/test";
import {
  type FrontmatterRow,
  getPreviewImageRowValue,
  PREVIEW_IMAGE_KEY,
  resolvePreviewImageSrc,
  upsertFrontmatterImageRow,
} from "./frontmatter.types";

describe("preview image frontmatter helpers", () => {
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
    expect(resolvePreviewImageSrc(null)).toBeNull();
  });

  it("reads the image row case-insensitively", () => {
    const rows: FrontmatterRow[] = [
      { id: "1", key: "title", type: "string", value: "Hello" },
      { id: "2", key: "Image", type: "string", value: "/og-image.png" },
    ];

    expect(getPreviewImageRowValue(rows)).toBe("/og-image.png");
    expect(getPreviewImageRowValue([{ id: "1", key: "title", type: "string", value: "Hello" }])).toBe(
      "",
    );
  });

  it("inserts, updates, and removes the image frontmatter row cleanly", () => {
    const initial: FrontmatterRow[] = [
      { id: "1", key: "title", type: "string", value: "Post" },
    ];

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
