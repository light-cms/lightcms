import { error, redirect } from "@sveltejs/kit";
import { getRepoFile, resolvePreviewBranch } from "#lib/server/cms";

import { getRepoCmsContext } from "#lib/server/cms-context";
import { normalizeContentPath } from "#lib/server/paths";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, url }) => {
  if (!locals.session) {
    throw redirect(302, "/auth");
  }

  let cmsContextResult: Awaited<ReturnType<typeof getRepoCmsContext>>;
  try {
    cmsContextResult = await getRepoCmsContext(locals.session.userId, url);
  } catch {
    throw redirect(302, "/cms");
  }

  const { ctx, query, selection } = cmsContextResult;
  const filePath = normalizeContentPath(params.path ?? "");
  if (!filePath) {
    throw error(400, "File path is required.");
  }

  try {
    const [file, previewBranch] = await Promise.all([
      getRepoFile(filePath, ctx),
      resolvePreviewBranch(ctx, selection.branch),
    ]);
    const lastSlashIndex = filePath.lastIndexOf("/");
    const parentPath = lastSlashIndex === -1 ? "" : filePath.slice(0, lastSlashIndex);

    return {
      file,
      filePath,
      parentPath,
      query,
      selection,
      previewBranch,
    };
  } catch {
    throw error(404, `File not found: ${filePath}`);
  }
};
