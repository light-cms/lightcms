import { describe, expect, it, vi } from "vite-plus/test";
import type { GitHubClient } from "#lib/server/github";
import {
  buildRawGithackUrl,
  isImageFile,
  pickUniqueImageFilename,
  sanitizeImageFilename,
  uploadRepoImage,
} from "./images";

function createHttpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

describe("image helpers", () => {
  it("detects image files from MIME type or filename extension", () => {
    expect(isImageFile({ name: "photo.png", type: "image/png" })).toBe(true);
    expect(isImageFile({ name: "diagram.webp", type: "" })).toBe(true);
    expect(isImageFile({ name: "clip.mp4", type: "video/mp4" })).toBe(false);
    expect(isImageFile({ name: "notes.md", type: "text/markdown" })).toBe(false);
  });

  it("sanitizes filenames and infers missing extensions from MIME type", () => {
    expect(sanitizeImageFilename("qcadesigner-e-gui.png", "image/png")).toEqual({
      stem: "qcadesigner-e-gui",
      extension: ".png",
    });
    expect(sanitizeImageFilename("../../My Screenshot (1).PNG", "image/png")).toEqual({
      stem: "My-Screenshot-1",
      extension: ".png",
    });
    expect(sanitizeImageFilename("pasted-image", "image/webp")).toEqual({
      stem: "pasted-image",
      extension: ".webp",
    });
    expect(sanitizeImageFilename("...png", "image/png")).toEqual({
      stem: "image",
      extension: ".png",
    });
  });

  it("builds raw.githack.com proxy URLs", () => {
    expect(
      buildRawGithackUrl(
        "Pratyay360/pratyay360.github.io",
        "main",
        "static/images/qcadesigner-e-gui.png",
      ),
    ).toBe(
      "https://raw.githack.com/Pratyay360/pratyay360.github.io/main/static/images/qcadesigner-e-gui.png",
    );

    expect(
      buildRawGithackUrl("owner/repo", "feature/media-assets", "static/images/my image.png"),
    ).toBe("https://raw.githack.com/owner/repo/feature/media-assets/static/images/my%20image.png");
  });

  it("picks original filename when available and appends a suffix on collision", () => {
    const existing = new Set(["qcadesigner-e-gui.png"]);

    expect(pickUniqueImageFilename("fresh-diagram", ".png", existing, () => "abc123")).toBe(
      "fresh-diagram.png",
    );
    expect(pickUniqueImageFilename("QCADesigner-E-GUI", ".png", existing, () => "abc123")).toBe(
      "QCADesigner-E-GUI-abc123.png",
    );
  });
});

describe("uploadRepoImage", () => {
  it("uploads binary bytes to static/images on the default branch and returns raw.githack.com URL", async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff]);
    const getRepo = vi.fn().mockResolvedValue({ data: { default_branch: "main" } });
    const getContent = vi.fn().mockRejectedValue(createHttpError(404, "Not Found"));
    const createOrUpdateFileContents = vi.fn().mockResolvedValue({
      data: {
        commit: { sha: "commit-sha-1" },
        content: { path: "static/images/qcadesigner-e-gui.png" },
      },
    });

    const client = {
      rest: {
        repos: {
          get: getRepo,
          getContent,
          createOrUpdateFileContents,
        },
      },
    } as unknown as GitHubClient;

    const result = await uploadRepoImage(
      {
        name: "qcadesigner-e-gui.png",
        type: "image/png",
        bytes: pngBytes,
      },
      {
        client,
        repository: "Pratyay360/pratyay360.github.io",
      },
    );

    expect(getRepo).toHaveBeenCalledWith({
      owner: "Pratyay360",
      repo: "pratyay360.github.io",
    });
    expect(createOrUpdateFileContents).toHaveBeenCalledWith({
      owner: "Pratyay360",
      repo: "pratyay360.github.io",
      path: "static/images/qcadesigner-e-gui.png",
      message: "Upload image qcadesigner-e-gui.png",
      content: Buffer.from(pngBytes).toString("base64"),
      branch: "main",
    });
    expect(result).toEqual({
      path: "static/images/qcadesigner-e-gui.png",
      url: "https://raw.githack.com/Pratyay360/pratyay360.github.io/main/static/images/qcadesigner-e-gui.png",
      branch: "main",
      commitSha: "commit-sha-1",
    });
  });

  it("avoids overwriting existing files in static/images by adding a unique suffix", async () => {
    const getContent = vi
      .fn()
      .mockResolvedValueOnce({
        data: [
          {
            name: "photo.png",
            path: "static/images/photo.png",
            sha: "existing-sha",
            type: "file",
          },
        ],
      })
      .mockRejectedValueOnce(createHttpError(404, "Not Found"));

    const createOrUpdateFileContents = vi.fn().mockImplementation(async ({ path }) => ({
      data: {
        commit: { sha: "commit-sha-2" },
        content: { path },
      },
    }));

    const client = {
      rest: {
        repos: {
          getContent,
          createOrUpdateFileContents,
        },
      },
    } as unknown as GitHubClient;

    const result = await uploadRepoImage(
      {
        name: "photo.png",
        type: "image/png",
        bytes: new Uint8Array([1, 2, 3]),
      },
      {
        client,
        repository: "owner/repo",
        branch: "drafts",
      },
    );

    expect(result.path).toMatch(/^static\/images\/photo-[0-9a-f]{6}\.png$/);
    expect(result.branch).toBe("drafts");
    expect(result.url).toBe(`https://raw.githack.com/owner/repo/drafts/${result.path}`);
  });
});
