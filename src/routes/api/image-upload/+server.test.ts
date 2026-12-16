import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { RequestEvent } from "./$types";

const { getCmsContextMock, uploadRepoImageMock, captureServerEventMock } = vi.hoisted(() => ({
  getCmsContextMock: vi.fn(),
  uploadRepoImageMock: vi.fn(),
  captureServerEventMock: vi.fn(),
}));

vi.mock("#lib/server/session", () => ({
  getCmsContext: getCmsContextMock,
}));

vi.mock("#lib/server/cms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("#lib/server/cms")>();
  return {
    ...actual,
    uploadRepoImage: uploadRepoImageMock,
  };
});

vi.mock("#lib/server/posthog", () => ({
  captureServerEvent: captureServerEventMock,
}));

import { POST } from "./+server";

function createUploadEvent(options: {
  url?: string;
  file?: File;
  userId?: string;
  extraFields?: Record<string, string>;
}) {
  const formData = new FormData();
  if (options.file) {
    formData.set("source", options.file);
  }
  if (options.extraFields) {
    for (const [key, value] of Object.entries(options.extraFields)) {
      formData.set(key, value);
    }
  }

  return {
    locals: options.userId ? { session: { userId: options.userId } } : {},
    request: new Request(options.url ?? "https://example.com/api/image-upload", {
      method: "POST",
      body: formData,
    }),
    url: new URL(options.url ?? "https://example.com/api/image-upload"),
  } as unknown as RequestEvent;
}

describe("POST /api/image-upload", () => {
  beforeEach(() => {
    getCmsContextMock.mockReset();
    uploadRepoImageMock.mockReset();
    captureServerEventMock.mockReset();
    delete process.env.CDN_URL;
    delete process.env.CDN_KEY;
  });

  it("returns 400 when no file is provided", async () => {
    const response = await POST(createUploadEvent({}));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "No file uploaded",
    });
  });

  it("returns 400 when CMS selection params are incomplete", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "test.png", {
      type: "image/png",
    });
    const response = await POST(
      createUploadEvent({
        url: "https://example.com/api/image-upload?repository=owner/repo",
        file,
        userId: "user-1",
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid CMS selection",
    });
  });

  it("returns 401 when uploading to a repository without a session", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "test.png", {
      type: "image/png",
    });
    const response = await POST(
      createUploadEvent({
        url: "https://example.com/api/image-upload?installation=42&repository=Pratyay360/pratyay360.github.io&branch=main",
        file,
      }),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("uploads an image to static/images in the repo and returns the raw.githack.com URL", async () => {
    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "qcadesigner-e-gui.png", {
      type: "image/png",
    });
    const fakeCtx = {
      client: {},
      repository: "Pratyay360/pratyay360.github.io",
      branch: "main",
    };
    getCmsContextMock.mockResolvedValue(fakeCtx);
    uploadRepoImageMock.mockResolvedValue({
      path: "static/images/qcadesigner-e-gui.png",
      url: "https://raw.githack.com/Pratyay360/pratyay360.github.io/main/static/images/qcadesigner-e-gui.png",
      branch: "main",
      commitSha: "abc123",
    });

    const response = await POST(
      createUploadEvent({
        url: "https://example.com/api/image-upload?installation=42&repository=Pratyay360/pratyay360.github.io&branch=main",
        file,
        userId: "user-1",
      }),
    );

    expect(response.status).toBe(200);
    expect(getCmsContextMock).toHaveBeenCalledWith(
      "user-1",
      42,
      "Pratyay360/pratyay360.github.io",
      "main",
    );
    expect(uploadRepoImageMock).toHaveBeenCalledWith(
      {
        name: "qcadesigner-e-gui.png",
        type: "image/png",
        bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
      },
      fakeCtx,
    );
    await expect(response.json()).resolves.toEqual({
      url: "https://raw.githack.com/Pratyay360/pratyay360.github.io/main/static/images/qcadesigner-e-gui.png",
      path: "static/images/qcadesigner-e-gui.png",
      branch: "main",
    });
  });

  it("rejects non-image uploads to static/images when no external CDN is configured", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "clip.mp4", {
      type: "video/mp4",
    });
    const response = await POST(
      createUploadEvent({
        url: "https://example.com/api/image-upload?installation=42&repository=owner/repo",
        file,
        userId: "user-1",
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Only image files can be uploaded to static/images.",
    });
  });

  it("falls back to data URL when no repository is selected and no CDN is configured", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "test.png", {
      type: "image/png",
    });
    const response = await POST(createUploadEvent({ file }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      url: `data:image/png;base64,${Buffer.from([1, 2, 3]).toString("base64")}`,
    });
  });
});
