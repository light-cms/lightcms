import { redirect } from "@sveltejs/kit";
import { initializeCollection, listCollectionEntries, resolvePreviewBranch } from "#lib/server/cms";

import { getConfiguredCollection } from "#lib/server/cms-context";
import { normalizeFolder } from "#lib/server/paths";
import { captureServerEvent } from "#lib/server/posthog";
import type { Actions, PageServerLoad } from "./$types";

function getInitializeErrorMessage(error: unknown): string {
  const fallback = "Failed to initialize collection";
  if (error instanceof Error) {
    const message = error.message.trim();
    if (message.length > 0) {
      return message;
    }
    return fallback;
  }
  if (typeof error === "string") {
    const trimmed = error.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
    return fallback;
  }
  return fallback;
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
  if (!locals.session) throw redirect(302, "/auth");

  const { collection, ctx, query, selection } = await getConfiguredCollection(
    locals.session.userId,
    url,
    params.collection,
  );
  const folder = normalizeFolder(url.searchParams.get("folder") ?? "");
  const [listing, previewBranch] = await Promise.all([
    listCollectionEntries(collection, ctx, folder),
    resolvePreviewBranch(ctx, selection.branch),
  ]);

  return {
    collection,
    folder,
    folders: listing.folders,
    entries: listing.entries,
    query,
    selection,
    previewBranch,
    primaryField: collection.view?.primary ?? collection.fields[0].name,
  };
};

export const actions: Actions = {
  initialize: async ({ locals, params, url }) => {
    if (!locals.session) throw redirect(302, "/auth");

    const { collection, ctx, query } = await getConfiguredCollection(
      locals.session.userId,
      url,
      params.collection,
    );

    try {
      await initializeCollection(collection, ctx);
    } catch (error) {
      const errorMessage = getInitializeErrorMessage(error);
      throw new Error(errorMessage, { cause: error });
    }

    await captureServerEvent(locals.session.userId, "collection_initialized");

    throw redirect(303, `/cms/${encodeURIComponent(collection.name)}?${query}`);
  },
};
