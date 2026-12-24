import { redirect } from "@sveltejs/kit";
import { listRepoTree } from "#lib/server/cms";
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
  const currentPath = normalizeContentPath(params.path ?? "");

  try {
    const tree = await listRepoTree(currentPath, ctx);
    return {
      tree,
      query,
      selection,
    };
  } catch (error) {
    return {
      tree: {
        currentPath,
        parentPath: null,
        breadcrumbs: [{ name: "Root", path: "" }],
        folders: [],
        files: [],
      },
      query,
      selection,
      error: error instanceof Error ? error.message : "Failed to load directory",
    };
  }
};
