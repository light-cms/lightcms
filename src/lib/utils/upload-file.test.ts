import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const { convertImageToWebpMock, uppyAddFileMock, uppyUploadMock, uppyDestroyMock, uppyUseMock } =
  vi.hoisted(() => ({
    convertImageToWebpMock: vi.fn(),
    uppyAddFileMock: vi.fn(),
    uppyUploadMock: vi.fn(),
    uppyDestroyMock: vi.fn(),
    uppyUseMock: vi.fn(),
  }));

const eventHandlers = new Map<string, (...args: unknown[]) => void>();

vi.mock("./image-convert", () => ({
  convertImageToWebp: convertImageToWebpMock,
}));

vi.mock("@uppy/core", () => {
  return {
    default: class MockUppy {
      use(...args: unknown[]) {
        uppyUseMock(...args);
        return this;
      }
      addFile(file: unknown) {
        return uppyAddFileMock(file);
      }
      on(event: string, handler: (...args: unknown[]) => void) {
        eventHandlers.set(event, handler);
        return this;
      }
      upload() {
        return uppyUploadMock();
      }
      destroy() {
        uppyDestroyMock();
      }
    },
  };
});

vi.mock("@uppy/xhr-upload", () => ({
  default: function MockXHRUpload() {},
}));

import { uploadFile } from "./upload-file";

describe("uploadFile", () => {
  beforeEach(() => {
    eventHandlers.clear();
    convertImageToWebpMock.mockReset();
    uppyAddFileMock.mockReset();
    uppyUploadMock.mockReset();
    uppyDestroyMock.mockReset();
    uppyUseMock.mockReset();
  });

  it("converts eligible images to webp before uploading with Uppy", async () => {
    const originalFile = new File([new Uint8Array([1, 2, 3])], "photo.png", {
      type: "image/png",
    });
    const convertedFile = new File([new Uint8Array([4, 5, 6])], "photo.webp", {
      type: "image/webp",
    });

    convertImageToWebpMock.mockResolvedValue(convertedFile);
    uppyAddFileMock.mockReturnValue("file-1");
    uppyUploadMock.mockImplementation(async () => {
      const onSuccess = eventHandlers.get("upload-success");
      onSuccess?.(
        { id: "file-1" },
        {
          body: {
            url: "https://raw.githack.com/owner/repo/main/static/images/photo.webp",
          },
        },
      );
    });

    const url = await uploadFile(originalFile, {
      selection: {
        installationId: 42,
        repository: "owner/repo",
        branch: "main",
      },
    });

    expect(convertImageToWebpMock).toHaveBeenCalledWith(originalFile);
    expect(uppyAddFileMock).toHaveBeenCalledWith({
      name: "photo.webp",
      type: "image/webp",
      data: convertedFile,
      meta: { name: "photo.webp", type: "image/webp" },
    });
    expect(uppyUseMock).toHaveBeenCalledWith(expect.any(Function), {
      endpoint: "/api/image-upload?installation=42&repository=owner%2Frepo&branch=main",
      fieldName: "source",
      formData: true,
      bundle: false,
    });
    expect(url).toBe("https://raw.githack.com/owner/repo/main/static/images/photo.webp");
    expect(uppyDestroyMock).toHaveBeenCalledTimes(1);
  });
});
