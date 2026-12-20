import { isImageFile, uploadRepoImage } from "#lib/server/cms";
import { type CmsSelection, tryGetCmsSelection } from "#lib/server/cms-context";
import { captureServerEvent } from "#lib/server/posthog";
import { getCmsContext } from "#lib/server/session";
import type { RequestHandler } from "./$types";

function getStringField(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return trimmed;
}

function hasCmsSelectionInput(url: URL, formData: FormData): boolean {
  if (
    url.searchParams.has("repository") ||
    url.searchParams.has("installation") ||
    url.searchParams.has("installationId")
  ) {
    return true;
  }
  return (
    getStringField(formData, "repository") !== null ||
    getStringField(formData, "installation") !== null ||
    getStringField(formData, "installationId") !== null
  );
}

function resolveUploadSelection(url: URL, formData: FormData): CmsSelection | null {
  const fromUrl = tryGetCmsSelection(url);
  if (fromUrl) {
    return fromUrl;
  }

  const repository = getStringField(formData, "repository");
  const rawInstallationId =
    getStringField(formData, "installation") ?? getStringField(formData, "installationId");
  const installationId = rawInstallationId ? Number(rawInstallationId) : NaN;
  const branch = getStringField(formData, "branch") ?? undefined;

  if (!repository || !Number.isInteger(installationId) || installationId <= 0) {
    return null;
  }

  return { installationId, repository, branch };
}

async function uploadToExternalCdn(source: File): Promise<string | null> {
  const apiKey = process.env.CDN_KEY?.trim();
  const cdnUrl = process.env.CDN_URL?.trim();
  if (!apiKey || !cdnUrl) {
    return null;
  }

  const buffer = await source.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");

  const uploadUrl = new URL(cdnUrl);
  if (!uploadUrl.searchParams.has("key")) {
    uploadUrl.searchParams.set("key", apiKey);
  }

  const form = new FormData();
  form.set("image", base64);
  form.set("name", source.name);

  const response = await fetch(uploadUrl.toString(), {
    method: "POST",
    body: form,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`CDN upload failed (${response.status}): ${text}`);
  }

  const result = (await response.json()) as {
    data?: {
      url?: string;
      display_url?: string;
      image?: { url?: string };
    };
    image?: { url?: string; display_url?: string };
    url?: string;
  };

  return (
    result.data?.url ??
    result.data?.display_url ??
    result.data?.image?.url ??
    result.image?.url ??
    result.image?.display_url ??
    result.url ??
    null
  );
}

async function toDataUrl(source: File): Promise<string> {
  const buffer = await source.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  return `data:${source.type};base64,${base64}`;
}

export const POST: RequestHandler = async ({ locals, request, url }) => {
  const incoming = await request.formData();
  const source = incoming.get("source");
  if (!(source instanceof File)) {
    return Response.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (source.size === 0) {
    return Response.json({ error: "Uploaded file is empty" }, { status: 400 });
  }

  const selectionRequested = hasCmsSelectionInput(url, incoming);
  const selection = resolveUploadSelection(url, incoming);

  if (selectionRequested && !selection) {
    return Response.json({ error: "Invalid CMS selection" }, { status: 400 });
  }

  if (selection) {
    if (!locals.session) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isImageFile(source)) {
      try {
        const cdnUrl = await uploadToExternalCdn(source);
        if (cdnUrl) {
          return Response.json({ url: cdnUrl });
        }
      } catch (cause) {
        console.warn("External CDN upload failed for non-image file:", cause);
      }
      return Response.json(
        { error: "Only image files can be uploaded to static/images." },
        { status: 400 },
      );
    }

    let ctx: Awaited<ReturnType<typeof getCmsContext>>;
    try {
      ctx = await getCmsContext(
        locals.session.userId,
        selection.installationId,
        selection.repository,
        selection.branch,
      );
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "GitHub installation not found for the user";
      return Response.json({ error: message }, { status: 403 });
    }

    try {
      const bytes = new Uint8Array(await source.arrayBuffer());
      const uploaded = await uploadRepoImage(
        {
          name: source.name,
          type: source.type,
          bytes,
        },
        ctx,
      );
      await captureServerEvent(locals.session.userId, "image_uploaded", {
        path: uploaded.path,
      });
      return Response.json({
        url: uploaded.url,
        path: uploaded.path,
        branch: uploaded.branch,
      });
    } catch (cause) {
      console.error("Repository image upload failed:", cause);
      const message =
        cause instanceof Error ? cause.message : "Failed to upload image to repository.";
      return Response.json({ error: message }, { status: 500 });
    }
  }

  try {
    const externalUrl = await uploadToExternalCdn(source);
    if (externalUrl) {
      return Response.json({ url: externalUrl });
    }
  } catch (cause) {
    console.warn("External CDN upload failed, falling back to data URL:", cause);
  }

  return Response.json({ url: await toDataUrl(source) });
};
