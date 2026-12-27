import { redirect } from "@sveltejs/kit";
import { listCollectionEntries, resolvePreviewBranch } from "#lib/server/cms";

import { getConfiguredCollection } from "#lib/server/cms-context";
import { normalizeFolder } from "#lib/server/paths";
import type { PageServerLoad } from "./$types";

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
