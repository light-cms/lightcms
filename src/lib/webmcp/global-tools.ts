import type { WebMCP } from "webmcp-types";
import type { DocNavSection } from "#lib/server/docs";
import {
  createWebMcpError,
  fitArrayPayloadToBudget,
  hasActiveUnsavedEditorChanges,
  truncateString,
} from "./registry";

export type AppRouteTarget =
  | "home"
  | "cms"
  | "collection"
  | "entry"
  | "tree"
  | "file"
  | "docs"
  | "demo"
  | "hall_of_fame"
  | "about"
  | "auth";

export interface GlobalToolsDeps {
  getDocsSections: () => DocNavSection[] | undefined;
  getLocale: () => string;
  getCurrentSearch: () => string;
  localizePath: (path: string) => string;
  navigate: (url: string) => Promise<void>;
  fetchImpl?: typeof fetch;
  hasUnsavedChanges?: () => boolean;
}

interface SearchDocItem {
  slug: string;
  title: string;
  section: string;
  badge: string | null;
  description: string;
}

function normalizePositiveInt(value: unknown, fallback: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.floor(value);
  if (rounded < 1) {
    return 1;
  }
  if (rounded > max) {
    return max;
  }
  return rounded;
}

function cleanPathSegment(value: string): string {
  return value.trim().replace(/^\/+|\/+$/g, "");
}

function buildCmsQueryParams(
  input: Record<string, unknown>,
  currentSearch: string,
): URLSearchParams {
  const existing = new URLSearchParams(currentSearch);
  const next = new URLSearchParams();

  const installationId =
    typeof input.installation_id === "number" && Number.isFinite(input.installation_id)
      ? String(Math.floor(input.installation_id))
      : existing.get("installation");
  const repository =
    typeof input.repository === "string" && input.repository.trim().length > 0
      ? input.repository.trim()
      : existing.get("repository");
  const branch =
    typeof input.branch === "string" && input.branch.trim().length > 0
      ? input.branch.trim()
      : existing.get("branch");

  if (installationId && installationId.length > 0) {
    next.set("installation", installationId);
  }
  if (repository && repository.length > 0) {
    next.set("repository", repository);
  }
  if (branch && branch.length > 0) {
    next.set("branch", branch);
  }
  return next;
}

function matchesDocQuery(item: SearchDocItem, needle: string): boolean {
  if (needle.length === 0) {
    return true;
  }
  const haystack = `${item.title} ${item.section} ${item.description} ${item.slug}`.toLowerCase();
  const tokens = needle.split(/\s+/).filter((token) => token.length > 0);
  return tokens.every((token) => haystack.includes(token));
}

async function resolveSections(
  deps: GlobalToolsDeps,
  signal: AbortSignal,
): Promise<{ sections: DocNavSection[] } | { error: ReturnType<typeof createWebMcpError> }> {
  const preloaded = deps.getDocsSections();
  if (preloaded && preloaded.length > 0) {
    return { sections: preloaded };
  }

  const fetchFn = deps.fetchImpl ?? fetch;
  try {
    const locale = encodeURIComponent(deps.getLocale());
    const response = await fetchFn(`/api/docs?locale=${locale}`, { signal });
    if (!response.ok) {
      return {
        error: createWebMcpError(
          `Could not load documentation index (${response.status}).`,
          "DOCS_FETCH_FAILED",
          true,
        ),
      };
    }
    const data = (await response.json()) as { sections?: DocNavSection[] };
    return { sections: Array.isArray(data.sections) ? data.sections : [] };
  } catch (cause) {
    if (signal.aborted) {
      return {
        error: createWebMcpError("Documentation search was cancelled.", "CANCELLED", true),
      };
    }
    const message = cause instanceof Error ? cause.message : "Could not load documentation index.";
    return {
      error: createWebMcpError(message, "DOCS_FETCH_FAILED", true),
    };
  }
}

function resolveTargetUrl(
  route: AppRouteTarget,
  input: Record<string, unknown>,
  deps: GlobalToolsDeps,
): { url: string } | { error: ReturnType<typeof createWebMcpError> } {
  const currentSearch = deps.getCurrentSearch();
  const cmsParams = buildCmsQueryParams(input, currentSearch);

  switch (route) {
    case "home":
      return { url: deps.localizePath("/") };
    case "about":
      return { url: deps.localizePath("/about") };
    case "demo":
      return { url: "/demo" };
    case "auth":
      return { url: "/auth" };
    case "docs": {
      const docSlug = typeof input.doc_slug === "string" ? cleanPathSegment(input.doc_slug) : "";
      if (docSlug.length > 0) {
        return { url: deps.localizePath(`/docs/${docSlug}`) };
      }
      return { url: deps.localizePath("/docs") };
    }
    case "hall_of_fame": {
      const showcaseSlug =
        typeof input.showcase_slug === "string" ? cleanPathSegment(input.showcase_slug) : "";
      if (showcaseSlug.length > 0) {
        return { url: deps.localizePath(`/hall-of-fame/${showcaseSlug}`) };
      }
      return { url: deps.localizePath("/hall-of-fame") };
    }
    case "cms": {
      const qs = cmsParams.toString();
      return { url: qs.length > 0 ? `/cms?${qs}` : "/cms" };
    }
    case "collection": {
      const collection = typeof input.collection === "string" ? input.collection.trim() : "";
      if (collection.length === 0) {
        return {
          error: createWebMcpError(
            "Collection name is required to open a collection.",
            "MISSING_COLLECTION",
            true,
          ),
        };
      }
      const folder = typeof input.folder === "string" ? cleanPathSegment(input.folder) : "";
      if (folder.length > 0) {
        cmsParams.set("folder", folder);
      }
      const qs = cmsParams.toString();
      const base = `/cms/${encodeURIComponent(collection)}`;
      return { url: qs.length > 0 ? `${base}?${qs}` : base };
    }
    case "entry": {
      const collection = typeof input.collection === "string" ? input.collection.trim() : "";
      const entrySlug = typeof input.entry_slug === "string" ? input.entry_slug.trim() : "";
      if (collection.length === 0 || entrySlug.length === 0) {
        return {
          error: createWebMcpError(
            "Both collection and entry_slug are required to open an entry.",
            "MISSING_ENTRY_TARGET",
            true,
          ),
        };
      }
      const folder = typeof input.folder === "string" ? cleanPathSegment(input.folder) : "";
      if (folder.length > 0) {
        cmsParams.set("folder", folder);
      }
      const qs = cmsParams.toString();
      const base = `/cms/${encodeURIComponent(collection)}/${encodeURIComponent(entrySlug)}`;
      return { url: qs.length > 0 ? `${base}?${qs}` : base };
    }
    case "tree": {
      const treePath = typeof input.tree_path === "string" ? cleanPathSegment(input.tree_path) : "";
      const qs = cmsParams.toString();
      const base = treePath.length > 0 ? `/cms/tree/${treePath}` : "/cms/tree";
      return { url: qs.length > 0 ? `${base}?${qs}` : base };
    }
    case "file": {
      const treePath = typeof input.tree_path === "string" ? cleanPathSegment(input.tree_path) : "";
      if (treePath.length === 0) {
        return {
          error: createWebMcpError(
            "File path (tree_path) is required to open a repository file.",
            "MISSING_FILE_PATH",
            true,
          ),
        };
      }
      const qs = cmsParams.toString();
      const base = `/cms/edit/${treePath}`;
      return { url: qs.length > 0 ? `${base}?${qs}` : base };
    }
  }
}

export function createGlobalTools(deps: GlobalToolsDeps): WebMCP.ModelContextTool[] {
  const searchDocsTool: WebMCP.ModelContextTool = {
    name: "search_docs",
    description:
      "Searches LightCMS documentation guides by topic, keyword, or section. Use when the user asks how LightCMS works or wants to find a guide before opening it.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Keywords or topic to match against guide titles, descriptions, and sections",
        },
        section: {
          type: "string",
          description: "Optional documentation section filter",
        },
        page: {
          type: "integer",
          minimum: 1,
          description: "1-based page number (defaults to 1)",
        },
        page_size: {
          type: "integer",
          minimum: 1,
          maximum: 12,
          description: "Results per page up to 12 (defaults to 12)",
        },
      },
    },
    outputSchema: {
      oneOf: [
        {
          type: "object",
          properties: {
            total_count: { type: "integer" },
            page: { type: "integer" },
            page_size: { type: "integer" },
            total_pages: { type: "integer" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  slug: {
                    type: "string",
                    description: "Guide slug passed to open_page",
                  },
                  title: { type: "string" },
                  section: { type: "string" },
                  badge: { type: ["string", "null"] },
                  description: { type: "string" },
                },
                required: ["slug", "title", "section", "description"],
              },
            },
            available_sections: {
              type: "array",
              items: { type: "string" },
            },
            suggestion: { type: "string" },
          },
          required: [
            "total_count",
            "page",
            "page_size",
            "total_pages",
            "items",
            "available_sections",
          ],
        },
        {
          type: "object",
          properties: {
            error: { type: "string" },
            code: { type: "string" },
            retryable: { type: "boolean" },
          },
          required: ["error"],
        },
      ],
    },
    annotations: {
      readOnlyHint: true,
    },
    async execute(input, { signal }) {
      const resolved = await resolveSections(deps, signal);
      if ("error" in resolved) {
        return resolved.error;
      }

      const query = typeof input.query === "string" ? input.query.trim().toLowerCase() : "";
      const sectionFilter =
        typeof input.section === "string" ? input.section.trim().toLowerCase() : "";
      const page = normalizePositiveInt(input.page, 1, 100);
      const pageSize = normalizePositiveInt(input.page_size, 12, 12);

      const availableSections = resolved.sections.map((sec) => sec.title);
      const allItems: SearchDocItem[] = [];
      for (const sec of resolved.sections) {
        if (sectionFilter.length > 0 && !sec.title.toLowerCase().includes(sectionFilter)) {
          continue;
        }
        for (const item of sec.items) {
          const entry: SearchDocItem = {
            slug: item.slug,
            title: truncateString(item.title, 80),
            section: truncateString(sec.title, 40),
            badge: item.badge ?? null,
            description: truncateString(item.description, 120),
          };
          if (matchesDocQuery(entry, query)) {
            allItems.push(entry);
          }
        }
      }

      const totalCount = allItems.length;
      const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize);
      const startIndex = (page - 1) * pageSize;
      const pageItems = allItems.slice(startIndex, startIndex + pageSize);

      const suggestion =
        totalCount === 0
          ? "No matching guides found. Try broader keywords or clear the section filter."
          : undefined;

      return fitArrayPayloadToBudget(
        (cappedItems) => ({
          total_count: totalCount,
          page,
          page_size: pageSize,
          total_pages: totalPages,
          items: cappedItems,
          available_sections: availableSections.slice(0, 8),
          ...(suggestion ? { suggestion } : {}),
        }),
        pageItems,
      );
    },
  };

  const openPageTool: WebMCP.ModelContextTool = {
    name: "open_page",
    description:
      "Navigates to a LightCMS route such as a documentation guide, publishing console, collection, entry editor, repository tree, or demo. Use when opening a specific page while preserving active repository context.",
    inputSchema: {
      type: "object",
      properties: {
        route: {
          type: "string",
          enum: [
            "home",
            "cms",
            "collection",
            "entry",
            "tree",
            "file",
            "docs",
            "demo",
            "hall_of_fame",
            "about",
            "auth",
          ],
          description: "Target destination area in LightCMS",
        },
        doc_slug: {
          type: "string",
          description: "Guide slug when opening a documentation page",
        },
        showcase_slug: {
          type: "string",
          description: "Project slug when opening a Hall of Fame entry",
        },
        installation_id: {
          type: "integer",
          description: "GitHub App installation ID for CMS routes",
        },
        repository: {
          type: "string",
          description: "Repository full name (owner/repo) for CMS routes",
        },
        branch: {
          type: "string",
          description: "Target branch name for CMS routes",
        },
        collection: {
          type: "string",
          description: "Collection name when opening a collection or entry",
        },
        entry_slug: {
          type: "string",
          description: "Entry slug or 'new' when opening an entry editor",
        },
        folder: {
          type: "string",
          description: "Optional subfolder path within a collection",
        },
        tree_path: {
          type: "string",
          description: "Repository directory or file path for tree or file editor routes",
        },
        discard_unsaved: {
          type: "boolean",
          description: "Set true only after the user confirms discarding unsaved editor changes",
        },
      },
      required: ["route"],
    },
    async execute(input) {
      const checkUnsaved = deps.hasUnsavedChanges ?? hasActiveUnsavedEditorChanges;
      const discardUnsaved = input.discard_unsaved === true;

      if (!discardUnsaved && checkUnsaved()) {
        return createWebMcpError(
          "The editor has unsaved changes.",
          "UNSAVED_CHANGES",
          true,
          "Ask the user whether to save or discard the draft, then retry open_page with discard_unsaved: true if discarding.",
        );
      }

      const route = input.route as AppRouteTarget;
      const validRoutes: readonly AppRouteTarget[] = [
        "home",
        "cms",
        "collection",
        "entry",
        "tree",
        "file",
        "docs",
        "demo",
        "hall_of_fame",
        "about",
        "auth",
      ];
      if (!validRoutes.includes(route)) {
        return createWebMcpError(`Unknown route "${String(input.route)}".`, "INVALID_ROUTE", true);
      }

      const target = resolveTargetUrl(route, input, deps);
      if ("error" in target) {
        return target.error;
      }

      await deps.navigate(target.url);
      return {
        status: "navigated",
        url: target.url,
      };
    },
  };

  return [searchDocsTool, openPageTool];
}
