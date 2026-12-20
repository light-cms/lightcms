import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { convertImageToWebp, isConvertibleToWebp, toWebpFilename } from "./image-convert";

describe("image-convert", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("isConvertibleToWebp", () => {
    it("matches jpg, jpeg, and png MIME types", () => {
      expect(isConvertibleToWebp({ name: "photo.jpg", type: "image/jpeg" })).toBe(true);
      expect(isConvertibleToWebp({ name: "photo.jpg", type: "image/jpg" })).toBe(true);
      expect(isConvertibleToWebp({ name: "diagram.png", type: "image/png" })).toBe(true);
      expect(
        isConvertibleToWebp({
          name: "pasted",
          type: "IMAGE/PNG; charset=utf-8",
        }),
      ).toBe(true);
    });

    it("falls back to file extension when MIME type is empty or generic", () => {
      expect(isConvertibleToWebp({ name: "photo.JPG", type: "" })).toBe(true);
      expect(isConvertibleToWebp({ name: "photo.jpeg", type: "" })).toBe(true);
      expect(
        isConvertibleToWebp({
          name: "diagram.PNG",
          type: "application/octet-stream",
        }),
      ).toBe(true);
    });

    it("ignores webp, animated/vector images, and non-image files", () => {
      expect(isConvertibleToWebp({ name: "already.webp", type: "image/webp" })).toBe(false);
      expect(isConvertibleToWebp({ name: "anim.gif", type: "image/gif" })).toBe(false);
      expect(isConvertibleToWebp({ name: "icon.svg", type: "image/svg+xml" })).toBe(false);
      expect(isConvertibleToWebp({ name: "clip.mp4", type: "video/mp4" })).toBe(false);
      expect(isConvertibleToWebp({ name: "notes.txt", type: "text/plain" })).toBe(false);
    });
  });

  describe("toWebpFilename", () => {
    it("replaces jpg, jpeg, and png extensions with .webp", () => {
      expect(toWebpFilename("photo.jpg")).toBe("photo.webp");
      expect(toWebpFilename("photo.JPEG")).toBe("photo.webp");
      expect(toWebpFilename("my.diagram.v2.png")).toBe("my.diagram.v2.webp");
      expect(toWebpFilename("folder/sub/pic.PNG")).toBe("pic.webp");
    });

    it("handles extensionless, dot-only, and empty filenames", () => {
      expect(toWebpFilename("pasted-image")).toBe("pasted-image.webp");
      expect(toWebpFilename(".png")).toBe("image.webp");
      expect(toWebpFilename("   ")).toBe("image.webp");
    });
  });

  describe("convertImageToWebp", () => {
    it("returns non-convertible files unchanged without touching DOM APIs", async () => {
      const webpFile = new File([new Uint8Array([1, 2, 3])], "photo.webp", {
        type: "image/webp",
      });
      const gifFile = new File([new Uint8Array([1, 2, 3])], "anim.gif", {
        type: "image/gif",
      });

      await expect(convertImageToWebp(webpFile)).resolves.toBe(webpFile);
      await expect(convertImageToWebp(gifFile)).resolves.toBe(gifFile);
    });

    it("returns original file unchanged when browser Canvas APIs are unavailable", async () => {
      const pngFile = new File([new Uint8Array([1, 2, 3])], "diagram.png", {
        type: "image/png",
      });

      await expect(convertImageToWebp(pngFile)).resolves.toBe(pngFile);
    });

    it("converts a png file to webp using Canvas and revokes the object URL", async () => {
      const pngFile = new File([new Uint8Array([1, 2, 3])], "My Screenshot.PNG", {
        type: "image/png",
        lastModified: 1700000000000,
      });
      const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46]);
      const drawImage = vi.fn();
      const toBlob = vi.fn((callback: BlobCallback) => {
        callback(new Blob([webpBytes], { type: "image/webp" }));
      });
      const canvas = {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ({ drawImage })),
        toBlob,
      };
      const createElement = vi.fn(() => canvas);
      const createObjectURL = vi.fn(() => "blob:mock-image");
      const revokeObjectURL = vi.fn();

      class MockImage {
        naturalWidth = 640;
        naturalHeight = 480;
        width = 640;
        height = 480;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;

        set src(_value: string) {
          queueMicrotask(() => {
            this.onload?.();
          });
        }
      }

      vi.stubGlobal("document", { createElement });
      vi.stubGlobal("Image", MockImage);
      vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

      const converted = await convertImageToWebp(pngFile, 0.9);

      expect(createObjectURL).toHaveBeenCalledWith(pngFile);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-image");
      expect(createElement).toHaveBeenCalledWith("canvas");
      expect(canvas.width).toBe(640);
      expect(canvas.height).toBe(480);
      expect(drawImage).toHaveBeenCalledTimes(1);
      expect(toBlob).toHaveBeenCalledWith(expect.any(Function), "image/webp", 0.9);
      expect(converted.name).toBe("My Screenshot.webp");
      expect(converted.type).toBe("image/webp");
      expect(converted.lastModified).toBe(1700000000000);
      expect(new Uint8Array(await converted.arrayBuffer())).toEqual(webpBytes);
    });

    it("falls back to original file if browser canvas.toBlob does not produce image/webp", async () => {
      const jpgFile = new File([new Uint8Array([1, 2, 3])], "photo.jpg", {
        type: "image/jpeg",
      });
      const canvas = {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ({ drawImage: vi.fn() })),
        toBlob: vi.fn((callback: BlobCallback) => {
          callback(new Blob([new Uint8Array([9, 9])], { type: "image/png" }));
        }),
      };

      class MockImage {
        naturalWidth = 100;
        naturalHeight = 100;
        width = 100;
        height = 100;
        onload: (() => void) | null = null;
        set src(_value: string) {
          queueMicrotask(() => this.onload?.());
        }
      }

      vi.stubGlobal("document", { createElement: vi.fn(() => canvas) });
      vi.stubGlobal("Image", MockImage);
      vi.stubGlobal("URL", {
        createObjectURL: vi.fn(() => "blob:mock"),
        revokeObjectURL: vi.fn(),
      });

      await expect(convertImageToWebp(jpgFile)).resolves.toBe(jpgFile);
    });

    it("falls back to original file and revokes URL when image decoding fails", async () => {
      const jpgFile = new File([new Uint8Array([1, 2, 3])], "broken.jpeg", {
        type: "image/jpeg",
      });
      const revokeObjectURL = vi.fn();

      class MockImage {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          queueMicrotask(() => this.onerror?.());
        }
      }

      vi.stubGlobal("document", { createElement: vi.fn() });
      vi.stubGlobal("Image", MockImage);
      vi.stubGlobal("URL", {
        createObjectURL: vi.fn(() => "blob:broken"),
        revokeObjectURL,
      });

      await expect(convertImageToWebp(jpgFile)).resolves.toBe(jpgFile);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:broken");
    });
  });
});
