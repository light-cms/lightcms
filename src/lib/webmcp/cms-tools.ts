import type { RouterClient } from "@orpc/server";
import type { WebMCP } from "webmcp-types";
import type { router } from "#lib/server/orpc/router";
import { createWebMcpError, fitArrayPayloadToBudget, truncateString } from "./registry";

export interface CmsSelectionState {
  installationId: number;
  repository: string;
  branch?: string | null;
}

export interface CmsRepositoryOption {
  installationId: number;
  fullName: string;
  defaultBranch?: string;
}

export interface CmsBranchOption {
  name: string;
  isDefault?: boolean;
}

export interface CmsCollectionOption {
  name: string;
  label?: string;
  path: string;
}

export interface CmsListedItem {
  kind: "folder" | "entry" | "file";
  name: string;
  path: string;
  slug?: string;
  title?: string;
  extension?: string;
}

export interface CmsPageState {
  authenticated?: boolean;
  selection: CmsSelectionState | null;
  repositories?: CmsRepositoryOption[];
  branches?: CmsBranchOption[];
  defaultBranch?: string;
  collections?: CmsCollectionOption[];
  activeCollection?: {
    name: string;
    path: string;
    primaryField?: string;
  } | null;
  currentFolder?: string;
  currentTreePath?: string;
  preloadedFolders?: Array<{ name: string; path: string }>;
  preloadedEntries?: Array<{
    slug: string;
    path: string;
    frontMatter?: Record<string, unknown>;
  }>;
  preloadedFiles?: Array<{
    name: string;
    path: string;
    extension?: string;
  }>;
}

export type CmsOrpcClient = RouterClient<typeof router>;

export interface CmsToolsDeps {
  getState: () => CmsPageState;
  getClient: () => CmsOrpcClient;
  navigate: (url: string) => Promise<void>;
  refresh: () => Promise<void>;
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

function cleanPath(value: string): string {
  return value.trim().replace(/^\/+|\/+$/g, "");
}

function joinSegments(base: string, child: string): string {
  const cleanBase = cleanPath(base);
  const cleanChild = cleanPath(child);
  if (cleanBase.length === 0) {
    return cleanChild;
  }
  if (cleanChild.length === 0) {
    return cleanBase;
  }
  return `${cleanBase}/${cleanChild}`;
}

function formatCause(cause: unknown, fallback: string): string {
  if (cause instanceof Error && cause.message.trim().length > 0) {
    return cause.message;
  }
  if (typeof cause === "string" && cause.trim().length > 0) {
    return cause;
  }
  return fallback;
}

function resolveActiveSelection(state: CmsPageState): CmsSelectionState | null {
  if (!state.selection) {
    return null;
  }
  if (!state.selection.installationId || !state.selection.repository) {
    return null;
  }
  return state.selection;
}

function buildSelectionQuery(selection: CmsSelectionState, branchOverride?: string): string {
  const params = new URLSearchParams({
    installation: String(selection.installationId),
    repository: selection.repository,
  });
  const branch = branchOverride ?? selection.branch ?? "";
  if (branch.trim().length > 0) {
    params.set("branch", branch.trim());
  }
  return params.toString();
}

function getEntryTitle(
  entry: { slug: string; frontMatter?: Record<string, unknown> },
  primaryField: string,
): string | undefined {
  const raw = entry.frontMatter?.[primaryField] ?? entry.frontMatter?.title;
  if (typeof raw === "string" && raw.trim().length > 0) {
    return truncateString(raw.trim(), 80);
  }
  return undefined;
}

function matchesItemQuery(item: CmsListedItem, needle: string): boolean {
  if (needle.length === 0) {
    return true;
  }
  const haystack = `${item.name} ${item.path} ${item.slug ?? ""} ${item.title ?? ""}`.toLowerCase();
  const tokens = needle.split(/\s+/).filter((token) => token.length > 0);
  return tokens.every((token) => haystack.includes(token));
}

export function createCmsTools(deps: CmsToolsDeps): WebMCP.ModelContextTool[] {
  const getCmsWorkspaceTool: WebMCP.ModelContextTool = {
    name: "get_cms_workspace",
    description:
      "Inspects the publishing console context, including available repositories, branches, collections, and active selection. Use before listing or modifying repository content when context is unknown.",
    inputSchema: {
      type: "object",
      properties: {
        repo_page: {
          type: "integer",
          minimum: 1,
          description: "1-based page number for repositories (defaults to 1)",
        },
        branch_page: {
          type: "integer",
          minimum: 1,
          description: "1-based page number for branches (defaults to 1)",
        },
      },
    },
    outputSchema: {
      oneOf: [
        {
          type: "object",
          properties: {
            authenticated: { type: "boolean" },
            selection: {
              type: ["object", "null"],
              properties: {
                installation_id: { type: "integer" },
                repository: { type: "string" },
                branch: { type: ["string", "null"] },
              },
            },
            default_branch: { type: "string" },
            total_repositories: { type: "integer" },
            repositories: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  installation_id: { type: "integer" },
                  full_name: { type: "string" },
                  default_branch: { type: "string" },
                },
                required: ["installation_id", "full_name"],
              },
            },
            total_branches: { type: "integer" },
            branches: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  is_default: { type: "boolean" },
                },
                required: ["name"],
              },
            },
            collections: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  label: { type: "string" },
                  path: { type: "string" },
                },
                required: ["name", "path"],
              },
            },
          },
          required: [
            "authenticated",
            "selection",
            "total_repositories",
            "repositories",
            "total_branches",
            "branches",
            "collections",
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
      untrustedContentHint: true,
    },
    async execute(input, { signal }) {
      const state = deps.getState();
      const selection = resolveActiveSelection(state);
      const repoPage = normalizePositiveInt(input.repo_page, 1, 100);
      const branchPage = normalizePositiveInt(input.branch_page, 1, 100);
      const pageSize = 6;

      const allRepos = (state.repositories ?? []).map((repo) => ({
        installation_id: repo.installationId,
        full_name: repo.fullName,
        ...(repo.defaultBranch ? { default_branch: repo.defaultBranch } : {}),
      }));

      let allBranches = (state.branches ?? []).map((b) => ({
        name: b.name,
        ...(b.isDefault !== undefined ? { is_default: b.isDefault } : {}),
      }));

      if (selection && allBranches.length === 0) {
        try {
          if (signal.aborted) {
            return createWebMcpError("Workspace inspection cancelled.", "CANCELLED", true);
          }
          const result = await deps.getClient().cms.listBranches({
            installationId: selection.installationId,
            repository: selection.repository,
          });
          allBranches = result.branches.map((b) => ({
            name: b.name,
            is_default: b.isDefault,
          }));
        } catch (cause) {
          return createWebMcpError(
            formatCause(cause, "Could not load repository branches."),
            "BRANCH_LIST_FAILED",
            true,
          );
        }
      }

      const pagedRepos = allRepos.slice((repoPage - 1) * pageSize, repoPage * pageSize);
      const pagedBranches = allBranches.slice((branchPage - 1) * pageSize, branchPage * pageSize);
      const collections = (state.collections ?? []).map((col) => ({
        name: col.name,
        ...(col.label ? { label: col.label } : {}),
        path: col.path,
      }));

      const selectionOutput = selection
        ? {
            installation_id: selection.installationId,
            repository: selection.repository,
            branch: selection.branch ?? null,
          }
        : null;

      return fitArrayPayloadToBudget(
        (cappedRepos) => ({
          authenticated: state.authenticated ?? true,
          selection: selectionOutput,
          ...(state.defaultBranch ? { default_branch: state.defaultBranch } : {}),
          total_repositories: allRepos.length,
          repositories: cappedRepos,
          total_branches: allBranches.length,
          branches: pagedBranches.slice(0, 6),
          collections: collections.slice(0, 6),
        }),
        pagedRepos,
      );
    },
  };

  const listCmsItemsTool: WebMCP.ModelContextTool = {
    name: "list_cms_items",
    description:
      "Lists and filters folders, collection entries, or repository files at a path. Use when browsing or searching content inside a selected repository branch.",
    inputSchema: {
      type: "object",
      properties: {
        scope: {
          type: "string",
          enum: ["collection", "tree"],
          description: "Whether to list a structured CMS collection or raw repository tree",
        },
        collection: {
          type: "string",
          description: "Collection name when browsing a collection",
        },
        path: {
          type: "string",
          description: "Subfolder inside the collection or directory path in the repository tree",
        },
        query: {
          type: "string",
          description: "Optional text filter matching item name, slug, or title",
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
          description: "Items per page up to 12 (defaults to 12)",
        },
      },
      required: ["scope"],
    },
    outputSchema: {
      oneOf: [
        {
          type: "object",
          properties: {
            scope: { type: "string", enum: ["collection", "tree"] },
            path: { type: "string" },
            total_count: { type: "integer" },
            page: { type: "integer" },
            page_size: { type: "integer" },
            total_pages: { type: "integer" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  kind: { type: "string", enum: ["folder", "entry", "file"] },
                  name: { type: "string" },
                  path: { type: "string" },
                  slug: { type: "string" },
                  title: { type: "string" },
                  extension: { type: "string" },
                },
                required: ["kind", "name", "path"],
              },
            },
            suggestion: { type: "string" },
          },
          required: ["scope", "path", "total_count", "page", "page_size", "total_pages", "items"],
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
      untrustedContentHint: true,
    },
    async execute(input, { signal }) {
      const state = deps.getState();
      const selection = resolveActiveSelection(state);
      if (!selection) {
        return createWebMcpError(
          "No repository is currently selected.",
          "NO_REPOSITORY_SELECTED",
          true,
          "Inspect available repositories with get_cms_workspace and open one with open_page first.",
        );
      }

      if (signal.aborted) {
        return createWebMcpError("Listing cancelled.", "CANCELLED", true);
      }

      const scope =
        input.scope === "tree" ? "tree" : input.scope === "collection" ? "collection" : null;
      if (!scope) {
        return createWebMcpError(
          "Invalid scope. Choose 'collection' or 'tree'.",
          "INVALID_SCOPE",
          true,
        );
      }

      const queryNeedle = typeof input.query === "string" ? input.query.trim().toLowerCase() : "";
      const page = normalizePositiveInt(input.page, 1, 100);
      const pageSize = normalizePositiveInt(input.page_size, 12, 12);
      const requestedPath = typeof input.path === "string" ? cleanPath(input.path) : "";

      const collected: CmsListedItem[] = [];
      let resolvedDisplayPath = requestedPath;

      if (scope === "collection") {
        const collectionName =
          typeof input.collection === "string" && input.collection.trim().length > 0
            ? input.collection.trim()
            : (state.activeCollection?.name ?? "");
        if (collectionName.length === 0) {
          return createWebMcpError(
            "Collection name is required when scope is 'collection'.",
            "MISSING_COLLECTION",
            true,
            "Call get_cms_workspace to view available collection names.",
          );
        }

        const primaryField = state.activeCollection?.primaryField ?? "title";
        const matchesActiveFolder =
          state.activeCollection?.name === collectionName &&
          (state.currentFolder ?? "") === requestedPath &&
          state.preloadedFolders !== undefined &&
          state.preloadedEntries !== undefined;

        if (matchesActiveFolder) {
          resolvedDisplayPath = joinSegments(
            state.activeCollection?.path ?? collectionName,
            requestedPath,
          );
          for (const folder of state.preloadedFolders ?? []) {
            collected.push({
              kind: "folder",
              name: folder.name,
              path: folder.path,
            });
          }
          for (const entry of state.preloadedEntries ?? []) {
            const title = getEntryTitle(entry, primaryField);
            collected.push({
              kind: "entry",
              name: `${entry.slug}.md`,
              path: entry.path,
              slug: entry.slug,
              ...(title ? { title } : {}),
            });
          }
        } else {
          try {
            const listing = await deps.getClient().cms.listCollection({
              installationId: selection.installationId,
              repository: selection.repository,
              branch: selection.branch ?? undefined,
              collectionName,
              folder: requestedPath,
            });
            resolvedDisplayPath = joinSegments(collectionName, requestedPath);
            for (const folder of listing.folders) {
              collected.push({
                kind: "folder",
                name: folder.name,
                path: folder.path,
              });
            }
            for (const entry of listing.entries) {
              const title = getEntryTitle(entry, primaryField);
              collected.push({
                kind: "entry",
                name: `${entry.slug}.md`,
                path: entry.path,
                slug: entry.slug,
                ...(title ? { title } : {}),
              });
            }
          } catch (cause) {
            return createWebMcpError(
              formatCause(cause, `Could not list collection "${collectionName}".`),
              "LIST_COLLECTION_FAILED",
              true,
            );
          }
        }
      } else {
        const targetPath =
          typeof input.path === "string" ? requestedPath : (state.currentTreePath ?? "");
        resolvedDisplayPath = targetPath.length > 0 ? targetPath : "/";

        const matchesActiveTree =
          (state.currentTreePath ?? "") === targetPath &&
          state.preloadedFolders !== undefined &&
          state.preloadedFiles !== undefined;

        if (matchesActiveTree) {
          for (const folder of state.preloadedFolders ?? []) {
            collected.push({
              kind: "folder",
              name: folder.name,
              path: folder.path,
            });
          }
          for (const file of state.preloadedFiles ?? []) {
            collected.push({
              kind: "file",
              name: file.name,
              path: file.path,
              ...(file.extension ? { extension: file.extension } : {}),
            });
          }
        } else {
          try {
            const tree = await deps.getClient().cms.listTree({
              installationId: selection.installationId,
              repository: selection.repository,
              branch: selection.branch ?? undefined,
              path: targetPath,
            });
            for (const folder of tree.folders) {
              collected.push({
                kind: "folder",
                name: folder.name,
                path: folder.path,
              });
            }
            for (const file of tree.files) {
              collected.push({
                kind: "file",
                name: file.name,
                path: file.path,
                ...(file.extension ? { extension: file.extension } : {}),
              });
            }
          } catch (cause) {
            return createWebMcpError(
              formatCause(cause, `Could not list repository path "${targetPath}".`),
              "LIST_TREE_FAILED",
              true,
            );
          }
        }
      }

      const filtered = collected.filter((item) => matchesItemQuery(item, queryNeedle));
      const totalCount = filtered.length;
      const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize);
      const startIndex = (page - 1) * pageSize;
      const pageItems = filtered.slice(startIndex, startIndex + pageSize);
      const suggestion =
        totalCount === 0
          ? "No matching items in this location. Clear the query filter or check another folder."
          : undefined;

      return fitArrayPayloadToBudget(
        (cappedItems) => ({
          scope,
          path: resolvedDisplayPath,
          total_count: totalCount,
          page,
          page_size: pageSize,
          total_pages: totalPages,
          items: cappedItems,
          ...(suggestion ? { suggestion } : {}),
        }),
        pageItems,
      );
    },
  };

  const createCmsBranchTool: WebMCP.ModelContextTool = {
    name: "create_cms_branch",
    description:
      "Creates a new branch in the active repository from an existing branch, tag, or commit ref and switches to it. Use when the user wants an isolated branch for editing.",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "New branch name (e.g. feature/new-post)",
        },
        from: {
          type: "string",
          description:
            "Source branch, tag, or commit SHA to branch from (defaults to active or default branch)",
        },
        switch_to_branch: {
          type: "boolean",
          description:
            "Whether to switch the active console view to the new branch (defaults to true)",
        },
      },
      required: ["name"],
    },
    async execute(input, { signal }) {
      const state = deps.getState();
      const selection = resolveActiveSelection(state);
      if (!selection) {
        return createWebMcpError(
          "No repository is currently selected.",
          "NO_REPOSITORY_SELECTED",
          true,
          "Select a repository first before creating a branch.",
        );
      }

      const name = typeof input.name === "string" ? input.name.trim() : "";
      if (name.length === 0) {
        return createWebMcpError("Branch name is required.", "MISSING_BRANCH_NAME", true);
      }

      const fromCandidate =
        typeof input.from === "string" && input.from.trim().length > 0
          ? input.from.trim()
          : (state.defaultBranch ?? selection.branch ?? "main");

      if (signal.aborted) {
        return createWebMcpError("Branch creation cancelled.", "CANCELLED", true);
      }

      try {
        await deps.getClient().cms.createBranch({
          installationId: selection.installationId,
          repository: selection.repository,
          name,
          from: fromCandidate,
        });
      } catch (cause) {
        return createWebMcpError(
          formatCause(cause, `Could not create branch "${name}" from "${fromCandidate}".`),
          "BRANCH_CREATE_FAILED",
          true,
        );
      }

      const shouldSwitch = input.switch_to_branch !== false;
      if (shouldSwitch) {
        const nextQuery = buildSelectionQuery(selection, name);
        await deps.navigate(`/cms?${nextQuery}`);
      } else {
        await deps.refresh();
      }

      return {
        status: "created",
        branch: name,
        from: fromCandidate,
        switched: shouldSwitch,
      };
    },
  };

  const createCmsItemTool: WebMCP.ModelContextTool = {
    name: "create_cms_item",
    description:
      "Creates a new folder or file in the active repository branch. Use when setting up a new directory, collection folder, or blank content file.",
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["folder", "file"],
          description: "Whether to create a folder or a file",
        },
        name: {
          type: "string",
          description: "Folder name or filename (e.g. tutorials or post.md)",
        },
        parent_path: {
          type: "string",
          description: "Parent repository directory path (defaults to current view path)",
        },
        initial_content: {
          type: "string",
          description: "Optional initial text content when creating a file",
        },
      },
      required: ["kind", "name"],
    },
    async execute(input, { signal }) {
      const state = deps.getState();
      const selection = resolveActiveSelection(state);
      if (!selection) {
        return createWebMcpError(
          "No repository is currently selected.",
          "NO_REPOSITORY_SELECTED",
          true,
        );
      }

      const kind = input.kind === "folder" ? "folder" : input.kind === "file" ? "file" : null;
      const name = typeof input.name === "string" ? cleanPath(input.name) : "";
      if (!kind || name.length === 0) {
        return createWebMcpError(
          "Both kind ('folder' or 'file') and name are required.",
          "INVALID_ITEM_INPUT",
          true,
        );
      }

      let defaultParent = "";
      if (state.activeCollection) {
        defaultParent = joinSegments(state.activeCollection.path, state.currentFolder ?? "");
      } else if (state.currentTreePath) {
        defaultParent = state.currentTreePath;
      }

      const parentPath =
        typeof input.parent_path === "string" ? cleanPath(input.parent_path) : defaultParent;

      if (signal.aborted) {
        return createWebMcpError("Item creation cancelled.", "CANCELLED", true);
      }

      try {
        if (kind === "folder") {
          const targetPath = parentPath.length > 0 ? parentPath : ".";
          await deps.getClient().cms.createFolder({
            installationId: selection.installationId,
            repository: selection.repository,
            branch: selection.branch ?? undefined,
            targetPath,
            name,
          });
          await deps.refresh();
          return {
            status: "created",
            kind: "folder",
            path: joinSegments(parentPath, name),
          };
        }

        const filePath = joinSegments(parentPath, name);
        let initialContent = typeof input.initial_content === "string" ? input.initial_content : "";
        if (initialContent.length === 0 && (name.endsWith(".md") || name.endsWith(".mdx"))) {
          const baseTitle = name.replace(/\.(md|mdx)$/, "");
          initialContent = `---\ntitle: "${baseTitle}"\ndate: "${new Date().toISOString()}"\n---\n\n`;
        }
        await deps.getClient().cms.createFile({
          installationId: selection.installationId,
          repository: selection.repository,
          branch: selection.branch ?? undefined,
          filePath,
          content: initialContent,
          message: `Create ${filePath}`,
        });
        await deps.refresh();
        return {
          status: "created",
          kind: "file",
          path: filePath,
        };
      } catch (cause) {
        return createWebMcpError(
          formatCause(cause, `Could not create ${kind} "${name}".`),
          "CREATE_ITEM_FAILED",
          true,
        );
      }
    },
  };

  const moveCmsItemsTool: WebMCP.ModelContextTool = {
    name: "move_cms_items",
    description:
      "Moves or renames one or more collection entries or repository files to another folder in a batch. Use when reorganizing content across folders.",
    inputSchema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              kind: {
                type: "string",
                enum: ["entry", "file"],
                description: "Whether the item is a collection entry or repository file",
              },
              path_or_slug: {
                type: "string",
                description:
                  "Entry slug (for collection entries) or full repository path (for files)",
              },
              collection: {
                type: "string",
                description: "Collection name when moving a collection entry",
              },
              from_folder: {
                type: "string",
                description: "Current subfolder inside the collection (optional)",
              },
              new_name: {
                type: "string",
                description: "Optional new slug or filename",
              },
            },
            required: ["kind", "path_or_slug"],
          },
          description: "Items to move or rename",
        },
        destination_folder: {
          type: "string",
          description: "Target folder path (empty string for root)",
        },
      },
      required: ["items", "destination_folder"],
    },
    async execute(input, { signal }) {
      const state = deps.getState();
      const selection = resolveActiveSelection(state);
      if (!selection) {
        return createWebMcpError(
          "No repository is currently selected.",
          "NO_REPOSITORY_SELECTED",
          true,
        );
      }

      const rawItems = Array.isArray(input.items) ? input.items : [];
      if (rawItems.length === 0) {
        return createWebMcpError("Provide at least one item to move.", "MISSING_ITEMS", true);
      }
      if (typeof input.destination_folder !== "string") {
        return createWebMcpError("destination_folder is required.", "MISSING_DESTINATION", true);
      }
      if (signal.aborted) {
        return createWebMcpError("Move cancelled.", "CANCELLED", true);
      }

      const destinationFolder = cleanPath(input.destination_folder);
      const client = deps.getClient();

      const results = await Promise.allSettled(
        rawItems.map(async (rawItem) => {
          const item = rawItem as Record<string, unknown>;
          const kind = item.kind === "entry" ? "entry" : item.kind === "file" ? "file" : null;
          const target = typeof item.path_or_slug === "string" ? item.path_or_slug.trim() : "";
          const newName = typeof item.new_name === "string" ? item.new_name.trim() : "";

          if (!kind || target.length === 0) {
            throw new Error("Each item requires kind ('entry' or 'file') and path_or_slug.");
          }

          if (kind === "entry") {
            const collectionName =
              typeof item.collection === "string" && item.collection.trim().length > 0
                ? item.collection.trim()
                : (state.activeCollection?.name ?? "");
            if (collectionName.length === 0) {
              throw new Error(`Missing collection name for entry "${target}".`);
            }
            const fromFolder =
              typeof item.from_folder === "string"
                ? cleanPath(item.from_folder)
                : (state.currentFolder ?? "");
            await client.cms.moveEntry({
              installationId: selection.installationId,
              repository: selection.repository,
              branch: selection.branch ?? undefined,
              collectionName,
              slug: target,
              currentSlug: target,
              ...(newName.length > 0 ? { newSlug: newName } : {}),
              fromFolder,
              toFolder: destinationFolder,
            });
            return target;
          }

          const fromPath = cleanPath(target);
          const currentFileName = fromPath.split("/").pop() ?? "";
          const finalFileName = newName.length > 0 ? newName : currentFileName;
          const toPath = joinSegments(destinationFolder, finalFileName);
          await client.cms.moveFile({
            installationId: selection.installationId,
            repository: selection.repository,
            branch: selection.branch ?? undefined,
            fromPath,
            toPath,
          });
          return fromPath;
        }),
      );

      const moved: string[] = [];
      const failed: Array<{ item: string; error: string }> = [];
      for (const [index, result] of results.entries()) {
        const raw = rawItems[index] as Record<string, unknown>;
        const label = typeof raw?.path_or_slug === "string" ? raw.path_or_slug : `item-${index}`;
        if (result.status === "fulfilled") {
          moved.push(result.value);
        } else {
          failed.push({
            item: label,
            error: formatCause(result.reason, "Move failed."),
          });
        }
      }

      if (moved.length > 0) {
        await deps.refresh();
      }

      if (failed.length > 0 && moved.length === 0) {
        return createWebMcpError(
          failed.map((f) => `${f.item}: ${f.error}`).join("; "),
          "MOVE_ITEMS_FAILED",
          true,
        );
      }

      return {
        status: failed.length > 0 ? "partial" : "moved",
        destination_folder: destinationFolder,
        moved_count: moved.length,
        failed_count: failed.length,
        ...(failed.length > 0 ? { failed } : {}),
      };
    },
  };

  const deleteCmsItemsTool: WebMCP.ModelContextTool = {
    name: "delete_cms_items",
    description:
      "Permanently deletes one or more entries, files, or folders from the active repository branch. Use only when the user explicitly confirms removing content from GitHub.",
    inputSchema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              kind: {
                type: "string",
                enum: ["entry", "file", "folder"],
                description: "Item type to delete",
              },
              path_or_slug: {
                type: "string",
                description: "Entry slug (for entries) or full repository path (for files/folders)",
              },
              collection: {
                type: "string",
                description: "Collection name when deleting a collection entry",
              },
              folder: {
                type: "string",
                description: "Subfolder inside the collection (optional)",
              },
            },
            required: ["kind", "path_or_slug"],
          },
          description: "Items to delete from the repository",
        },
      },
      required: ["items"],
    },
    annotations: {
      consequentialHint: true,
    },
    async execute(input, { signal }) {
      const state = deps.getState();
      const selection = resolveActiveSelection(state);
      if (!selection) {
        return createWebMcpError(
          "No repository is currently selected.",
          "NO_REPOSITORY_SELECTED",
          true,
        );
      }

      const rawItems = Array.isArray(input.items) ? input.items : [];
      if (rawItems.length === 0) {
        return createWebMcpError("Provide at least one item to delete.", "MISSING_ITEMS", true);
      }
      if (signal.aborted) {
        return createWebMcpError("Deletion cancelled.", "CANCELLED", true);
      }

      const client = deps.getClient();
      const results = await Promise.allSettled(
        rawItems.map(async (rawItem) => {
          const item = rawItem as Record<string, unknown>;
          const kind =
            item.kind === "entry"
              ? "entry"
              : item.kind === "file"
                ? "file"
                : item.kind === "folder"
                  ? "folder"
                  : null;
          const target = typeof item.path_or_slug === "string" ? item.path_or_slug.trim() : "";

          if (!kind || target.length === 0) {
            throw new Error(
              "Each item requires kind ('entry', 'file', or 'folder') and path_or_slug.",
            );
          }

          if (kind === "entry") {
            const collectionName =
              typeof item.collection === "string" && item.collection.trim().length > 0
                ? item.collection.trim()
                : (state.activeCollection?.name ?? "");
            if (collectionName.length === 0) {
              throw new Error(`Missing collection name for entry "${target}".`);
            }
            const folder =
              typeof item.folder === "string"
                ? cleanPath(item.folder)
                : (state.currentFolder ?? "");
            await client.cms.deleteEntry({
              installationId: selection.installationId,
              repository: selection.repository,
              branch: selection.branch ?? undefined,
              collectionName,
              slug: target,
              folder,
            });
            return target;
          }

          if (kind === "file") {
            const filePath = cleanPath(target);
            await client.cms.removeFile({
              installationId: selection.installationId,
              repository: selection.repository,
              branch: selection.branch ?? undefined,
              filePath,
            });
            return filePath;
          }

          const directoryPath = cleanPath(target);
          await client.cms.deleteFolder({
            installationId: selection.installationId,
            repository: selection.repository,
            branch: selection.branch ?? undefined,
            directoryPath,
          });
          return directoryPath;
        }),
      );

      const deleted: string[] = [];
      const failed: Array<{ item: string; error: string }> = [];
      for (const [index, result] of results.entries()) {
        const raw = rawItems[index] as Record<string, unknown>;
        const label = typeof raw?.path_or_slug === "string" ? raw.path_or_slug : `item-${index}`;
        if (result.status === "fulfilled") {
          deleted.push(result.value);
        } else {
          failed.push({
            item: label,
            error: formatCause(result.reason, "Deletion failed."),
          });
        }
      }

      if (deleted.length > 0) {
        await deps.refresh();
      }

      if (failed.length > 0 && deleted.length === 0) {
        return createWebMcpError(
          failed.map((f) => `${f.item}: ${f.error}`).join("; "),
          "DELETE_ITEMS_FAILED",
          true,
        );
      }

      return {
        status: failed.length > 0 ? "partial" : "deleted",
        deleted_count: deleted.length,
        failed_count: failed.length,
        ...(failed.length > 0 ? { failed } : {}),
      };
    },
  };

  return [
    getCmsWorkspaceTool,
    listCmsItemsTool,
    createCmsBranchTool,
    createCmsItemTool,
    moveCmsItemsTool,
    deleteCmsItemsTool,
  ];
}
