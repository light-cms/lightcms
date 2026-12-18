import Uppy from "@uppy/core";
import XHRUpload from "@uppy/xhr-upload";
import { convertImageToWebp } from "./image-convert";

export interface UploadSelection {
  installationId: number;
  repository: string;
  branch?: string | null;
}

export interface UploadOptions {
  maxFileSize?: number;
  allowedFileTypes?: string[];
  endpoint?: string;
  fieldName?: string;
  selection?: UploadSelection;
}

function buildUploadEndpoint(endpoint: string, selection?: UploadSelection): string {
  if (!selection) {
    return endpoint;
  }
  const params = new URLSearchParams({
    installation: String(selection.installationId),
    repository: selection.repository,
  });
  const branch = selection.branch?.trim();
  if (branch && branch.length > 0) {
    params.set("branch", branch);
  }
  const separator = endpoint.includes("?") ? "&" : "?";
  return `${endpoint}${separator}${params.toString()}`;
}

function extractUploadErrorMessage(err: unknown, response?: unknown): string {
  if (typeof response === "object" && response !== null) {
    const typedResponse = response as {
      body?: { error?: string };
      responseText?: string;
    };
    if (typeof typedResponse.body?.error === "string" && typedResponse.body.error.length > 0) {
      return typedResponse.body.error;
    }
    if (typeof typedResponse.responseText === "string") {
      try {
        const parsed = JSON.parse(typedResponse.responseText) as {
          error?: string;
        };
        if (typeof parsed.error === "string" && parsed.error.length > 0) {
          return parsed.error;
        }
      } catch {
        /* ignore malformed JSON error body */
      }
    }
  }
  if (err instanceof Error && err.message.length > 0) {
    return err.message;
  }
  const text = String(err);
  if (text.length > 0) {
    return text;
  }
  return "Upload failed";
}

export async function uploadFile(file: File, opts: UploadOptions = {}): Promise<string> {
  const {
    maxFileSize = 50 * 1024 * 1024,
    allowedFileTypes = ["image/*", "video/*", "audio/*"],
    endpoint = "/api/image-upload",
    fieldName = "source",
    selection,
  } = opts;

  const fileToUpload = await convertImageToWebp(file);
  const targetEndpoint = buildUploadEndpoint(endpoint, selection);

  return new Promise((resolve, reject) => {
    const uppy = new Uppy({
      autoProceed: false,
      restrictions: { maxFileSize, allowedFileTypes },
    }).use(XHRUpload, {
      endpoint: targetEndpoint,
      fieldName,
      formData: true,
      bundle: false,
    });

    const id = uppy.addFile({
      name: fileToUpload.name,
      type: fileToUpload.type,
      data: fileToUpload,
      meta: { name: fileToUpload.name, type: fileToUpload.type },
    });

    if (!id) {
      uppy.destroy();
      reject(new Error("Could not add file to uploader."));
      return;
    }

    const destroySafely = () => {
      try {
        uppy.destroy();
      } catch {
        /* ignore */
      }
    };

    const onSuccess = (addedFile: unknown, response: unknown) => {
      const typedFile = addedFile as { id: string } | undefined;
      if (!typedFile || typedFile.id !== id) return;
      const typedResponse = response as {
        body?: { url?: string; image?: { url?: string } };
        uploadURL?: string;
        responseText?: string;
      };
      let url =
        typedResponse.body?.url ?? typedResponse.body?.image?.url ?? typedResponse.uploadURL;
      if (!url && typeof typedResponse.responseText === "string") {
        try {
          const parsed = JSON.parse(typedResponse.responseText) as {
            url?: string;
          };
          url = parsed.url;
        } catch {
          /* ignore */
        }
      }
      if (url) {
        resolve(url);
      } else {
        reject(new Error("Upload succeeded but no URL was returned."));
      }
      destroySafely();
    };

    const onError = (addedFile: unknown, err: unknown, response?: unknown) => {
      const typedFile = addedFile as { id: string } | undefined;
      if (typedFile && typedFile.id !== id) return;
      reject(new Error(extractUploadErrorMessage(err, response)));
      destroySafely();
    };

    uppy.on("upload-success", onSuccess as never);
    uppy.on("upload-error", onError as never);
    uppy.on("error", (err: unknown) => {
      reject(err instanceof Error ? err : new Error(String(err)));
      destroySafely();
    });

    void uppy.upload().catch((err: unknown) => {
      reject(err instanceof Error ? err : new Error(String(err)));
      destroySafely();
    });
  });
}
