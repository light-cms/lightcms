import { requireMcpAuth } from "@better-auth/mcp";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { createMcpHandler, experimental_setToolOutcome, withMcpAuth } from "mcp-handler";
import { z } from "zod";
import { buildEntrySchema, isUnderscoreFile, slugSchema } from "#lib/schemas/entry";
import { getAuth, resolveMcpResources } from "#lib/server/auth";
import {
  createCollectionEntry,
  createCollectionFolder,
  createFileAtPath,
  createFolderAtPath,
  deleteCollectionEntry,
  deleteFolderAtPath,
  deleteRepoFile,
  EntryNotFoundError,
  FolderNotFoundError,
  getCollectionEntry,
  getRepoFile,
  listCollectionEntries,
  listDirectory,
  listRepoTree,
  resolveRepository,
  saveRepoFile,
  updateCollectionEntry,
} from "#lib/server/cms";
import { getCollection, type LightCmsCollection } from "#lib/server/config";
import { loadDocEntries } from "#lib/server/docs";
import { listBranches, listRepositories } from "#lib/server/github";
import { getCmsContext, listGitHubInstallations } from "#lib/server/session";

const repoSelectionFields = {
  installationId: z.number().int().positive(),
  repository: z.string().trim().min(1),
  branch: z.string().trim().optional(),
};

export interface McpSessionLookup {
  user: {
    id: string;
    email?: string | null;
    name?: string | null;
  };
}

export interface LightCmsMcpDeps {
  resource?: string;
  requiredScopes?: readonly string[];
  getSession?: (headers: Headers) => Promise<McpSessionLookup | null>;
  getCmsContext?: typeof getCmsContext;
  listInstallations?: typeof listGitHubInstallations;
  listRepositories?: typeof listRepositories;
  listBranches?: typeof listBranches;
  loadDocs?: typeof loadDocEntries;
}

interface McpToolContext {
  mcpReq: { id: string | number };
  http?: { req?: Request; authInfo?: AuthInfo };
}

function getAuthenticatedUserId(ctx: McpToolContext): string | null {
  const userId = ctx.http?.authInfo?.extra?.userId;
  if (typeof userId === "string" && userId.trim().length > 0) {
    return userId;
  }
  return null;
}

function jsonToolResult(result: Record<string, unknown>) {
  return {
    structuredContent: result,
    content: [{ type: "text" as const, text: JSON.stringify(result) }],
  };
}

function toolError(
  ctx: McpToolContext,
  message: string,
  outcome: "api_error" | "tool_error" | "execution_failure" | "request_error",
  errorType: string,
) {
  experimental_setToolOutcome(ctx, { outcome, errorType });
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

function formatErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error && cause.message.trim().length > 0) {
    return cause.message;
  }
  return fallback;
}

function resolveCollectionOrError(
  ctx: McpToolContext,
  collectionName: string,
): { collection: LightCmsCollection } | { error: ReturnType<typeof toolError> } {
  try {
    return { collection: getCollection(collectionName) };
  } catch {
    return {
      error: toolError(
        ctx,
        `Collection not found: ${collectionName}`,
        "request_error",
        "not_found",
      ),
    };
  }
}

function buildCmsQueryString(installationId: number, repository: string, branch?: string): string {
  const params = new URLSearchParams({
    installation: String(installationId),
    repository,
  });
  if (branch && branch.trim().length > 0) {
    params.set("branch", branch.trim());
  }
  return params.toString();
}

function matchesQuery(haystack: string, query: string): boolean {
  if (query.length === 0) {
    return true;
  }
  const lower = haystack.toLowerCase();
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0);
  return tokens.every((token) => lower.includes(token));
}

export async function verifyMcpRequest(
  req: Request,
  bearerToken?: string,
  getSessionFn?: (headers: Headers) => Promise<McpSessionLookup | null>,
): Promise<AuthInfo | undefined> {
  const lookupSession =
    getSessionFn ??
    (async (headers: Headers) => {
      const session = await getAuth().api.getSession({ headers });
      if (!session?.user) {
        return null;
      }
      return { user: session.user };
    });

  const session = await lookupSession(req.headers);
  if (!session?.user?.id) {
    return undefined;
  }

  return {
    token: bearerToken ?? "session-cookie",
    clientId: "lightcms-mcp",
    scopes: ["mcp:tools"],
    extra: {
      userId: session.user.id,
      ...(session.user.email ? { email: session.user.email } : {}),
    },
  };
}

function formatFrontMatterValue(value: unknown, fallback: string): string {
  if (typeof value === "string") return value;
  if (value === undefined || value === null) return fallback;
  const serialized = JSON.stringify(value);
  return serialized ?? fallback;
}

export function createLightCmsMcpHandler(deps: LightCmsMcpDeps = {}) {
  const resolveCmsContext = deps.getCmsContext ?? getCmsContext;
  const resolveInstallations = deps.listInstallations ?? listGitHubInstallations;
  const resolveRepositories = deps.listRepositories ?? listRepositories;
  const resolveBranches = deps.listBranches ?? listBranches;
  const resolveDocs = deps.loadDocs ?? loadDocEntries;

  const baseHandler = createMcpHandler(
    (server) => {
      server.registerTool(
        "search_contents",
        {
          title: "Search Contents",
          description:
            "Search LightCMS documentation guides, collection entries, or repository files.",
          inputSchema: z.object({
            query: z.string().default(""),
            scope: z.enum(["docs", "collection", "tree"]).default("docs"),
            installationId: z.number().int().positive().optional(),
            repository: z.string().trim().optional(),
            branch: z.string().trim().optional(),
            collection: z.string().trim().optional(),
            path: z.string().default(""),
          }),
          annotations: { readOnlyHint: true },
        },
        async (input, ctx) => {
          if (input.scope === "docs") {
            const docs = await resolveDocs();
            const results = docs
              .filter((doc) =>
                matchesQuery(
                  `${doc.title} ${doc.section} ${doc.description} ${doc.slug}`,
                  input.query.trim(),
                ),
              )
              .slice(0, 20)
              .map((doc) => ({
                id: doc.slug,
                title: doc.title,
                url: `/docs/${doc.slug}`,
                section: doc.section,
                description: doc.description,
              }));
            return jsonToolResult({
              scope: "docs",
              total: results.length,
              results,
            });
          }

          const userId = getAuthenticatedUserId(ctx);
          if (!userId) {
            return toolError(ctx, "Authentication required.", "request_error", "unauthorized");
          }
          if (!input.installationId || !input.repository) {
            return toolError(
              ctx,
              "installationId and repository are required when searching collection or tree contents.",
              "request_error",
              "invalid_params",
            );
          }

          try {
            const cmsCtx = await resolveCmsContext(
              userId,
              input.installationId,
              input.repository,
              input.branch,
            );
            const cmsQuery = buildCmsQueryString(
              input.installationId,
              input.repository,
              input.branch,
            );

            if (input.scope === "collection") {
              if (!input.collection) {
                return toolError(
                  ctx,
                  "collection is required when scope is 'collection'.",
                  "request_error",
                  "invalid_params",
                );
              }
              const resolvedCol = resolveCollectionOrError(ctx, input.collection);
              if ("error" in resolvedCol) {
                return resolvedCol.error;
              }
              const listing = await listCollectionEntries(
                resolvedCol.collection,
                cmsCtx,
                input.path,
              );
              const results = listing.entries
                .filter((entry) =>
                  matchesQuery(
                    `${entry.slug} ${entry.path} ${formatFrontMatterValue(entry.frontMatter?.title, "")}`,
                    input.query.trim(),
                  ),
                )
                .slice(0, 20)
                .map((entry) => ({
                  id: entry.slug,
                  title: formatFrontMatterValue(entry.frontMatter?.title, entry.slug),
                  path: entry.path,
                  url: `/cms/${encodeURIComponent(resolvedCol.collection.name)}/${encodeURIComponent(entry.slug)}?${cmsQuery}`,
                }));
              return jsonToolResult({
                scope: "collection",
                collection: resolvedCol.collection.name,
                total: results.length,
                results,
              });
            }

            const tree = await listRepoTree(input.path, cmsCtx);
            const results = tree.files
              .filter((file) => matchesQuery(`${file.name} ${file.path}`, input.query.trim()))
              .slice(0, 20)
              .map((file) => ({
                id: file.path,
                title: file.name,
                path: file.path,
                url: `/cms/edit/${file.path}?${cmsQuery}`,
              }));
            return jsonToolResult({
              scope: "tree",
              path: tree.currentPath,
              total: results.length,
              results,
            });
          } catch (cause) {
            return toolError(
              ctx,
              formatErrorMessage(cause, "Could not search contents."),
              "api_error",
              "search_failed",
            );
          }
        },
      );

      server.registerTool(
        "read_content",
        {
          title: "Read Content",
          description:
            "Read full text and metadata for a documentation guide, collection entry, or repository file.",
          inputSchema: z.object({
            scope: z.enum(["docs", "entry", "file"]).optional(),
            slug: z.string().trim().optional(),
            collection: z.string().trim().optional(),
            folder: z.string().default(""),
            filePath: z.string().trim().optional(),
            installationId: z.number().int().positive().optional(),
            repository: z.string().trim().optional(),
            branch: z.string().trim().optional(),
          }),
          annotations: { readOnlyHint: true },
        },
        async (input, ctx) => {
          const inferredScope =
            input.scope ?? (input.filePath ? "file" : input.collection ? "entry" : "docs");

          if (inferredScope === "docs") {
            if (!input.slug) {
              return toolError(
                ctx,
                "slug is required when reading a documentation guide.",
                "request_error",
                "invalid_params",
              );
            }
            const docs = await resolveDocs();
            const doc = docs.find((d) => d.slug === input.slug);
            if (!doc) {
              return toolError(ctx, `Guide not found: ${input.slug}`, "tool_error", "not_found");
            }
            return jsonToolResult({
              id: doc.slug,
              title: doc.title,
              url: `/docs/${doc.slug}`,
              section: doc.section,
              text: doc.raw,
            });
          }

          const userId = getAuthenticatedUserId(ctx);
          if (!userId) {
            return toolError(ctx, "Authentication required.", "request_error", "unauthorized");
          }
          if (!input.installationId || !input.repository) {
            return toolError(
              ctx,
              "installationId and repository are required.",
              "request_error",
              "invalid_params",
            );
          }

          try {
            const cmsCtx = await resolveCmsContext(
              userId,
              input.installationId,
              input.repository,
              input.branch,
            );
            const cmsQuery = buildCmsQueryString(
              input.installationId,
              input.repository,
              input.branch,
            );

            if (inferredScope === "entry") {
              if (!input.collection || !input.slug) {
                return toolError(
                  ctx,
                  "collection and slug are required when reading a collection entry.",
                  "request_error",
                  "invalid_params",
                );
              }
              const resolvedCol = resolveCollectionOrError(ctx, input.collection);
              if ("error" in resolvedCol) {
                return resolvedCol.error;
              }
              const entry = await getCollectionEntry(
                resolvedCol.collection,
                input.slug,
                cmsCtx,
                input.folder,
              );
              return jsonToolResult({
                id: entry.slug,
                title: formatFrontMatterValue(entry.frontMatter?.title, entry.slug),
                path: entry.path,
                url: `/cms/${encodeURIComponent(resolvedCol.collection.name)}/${encodeURIComponent(entry.slug)}?${cmsQuery}`,
                frontMatter: entry.frontMatter,
                text: entry.body,
                sha: entry.sha,
              });
            }

            if (!input.filePath) {
              return toolError(
                ctx,
                "filePath is required when reading a repository file.",
                "request_error",
                "invalid_params",
              );
            }
            const file = await getRepoFile(input.filePath, cmsCtx);
            return jsonToolResult({
              id: file.path,
              title: file.filename,
              path: file.path,
              url: `/cms/edit/${file.path}?${cmsQuery}`,
              frontMatter: file.frontMatter,
              text: file.body,
              sha: file.sha,
            });
          } catch (cause) {
            if (cause instanceof EntryNotFoundError) {
              return toolError(ctx, cause.message, "tool_error", "not_found");
            }
            return toolError(
              ctx,
              formatErrorMessage(cause, "Could not read content."),
              "api_error",
              "read_failed",
            );
          }
        },
      );

      server.registerTool(
        "open_content",
        {
          title: "Open Content Workspace",
          description:
            "List accessible GitHub repositories, branches, collections, or directory contents for the signed-in user.",
          inputSchema: z.object({
            installationId: z.number().int().positive().optional(),
            repository: z.string().trim().optional(),
            branch: z.string().trim().optional(),
            collection: z.string().trim().optional(),
            path: z.string().default(""),
          }),
          annotations: { readOnlyHint: true },
        },
        async (input, ctx) => {
          const userId = getAuthenticatedUserId(ctx);
          if (!userId) {
            return toolError(ctx, "Authentication required.", "request_error", "unauthorized");
          }

          try {
            if (!input.installationId || !input.repository) {
              const installations = await resolveInstallations(userId);
              const repoGroups = await Promise.all(
                installations.map(async (inst) => {
                  const cmsCtx = await resolveCmsContext(userId, inst.installationId);
                  const repos = await resolveRepositories(cmsCtx.client);
                  return repos.map((repo) => ({
                    installationId: inst.installationId,
                    accountLogin: inst.accountLogin,
                    fullName: repo.fullName,
                    defaultBranch: repo.defaultBranch,
                    url: `/cms?${buildCmsQueryString(inst.installationId, repo.fullName, repo.defaultBranch)}`,
                  }));
                }),
              );
              const repositories = repoGroups.flat();
              return jsonToolResult({ repositories });
            }

            const cmsCtx = await resolveCmsContext(
              userId,
              input.installationId,
              input.repository,
              input.branch,
            );
            const cmsQuery = buildCmsQueryString(
              input.installationId,
              input.repository,
              input.branch,
            );

            if (input.collection) {
              const resolvedCol = resolveCollectionOrError(ctx, input.collection);
              if ("error" in resolvedCol) {
                return resolvedCol.error;
              }
              const listing = await listCollectionEntries(
                resolvedCol.collection,
                cmsCtx,
                input.path,
              );
              return jsonToolResult({
                collection: resolvedCol.collection.name,
                folder: input.path,
                url: `/cms/${encodeURIComponent(resolvedCol.collection.name)}?${cmsQuery}`,
                folders: listing.folders,
                entries: listing.entries.map((entry) => ({
                  slug: entry.slug,
                  path: entry.path,
                  title: formatFrontMatterValue(entry.frontMatter?.title, entry.slug),
                })),
              });
            }

            if (input.path.trim().length > 0) {
              const tree = await listRepoTree(input.path, cmsCtx);
              return jsonToolResult({
                treePath: tree.currentPath,
                url: `/cms/tree/${tree.currentPath}?${cmsQuery}`,
                folders: tree.folders,
                files: tree.files,
              });
            }

            const repo = resolveRepository(cmsCtx);
            const [branches, rootEntries] = await Promise.all([
              resolveBranches(cmsCtx.client, repo),
              listDirectory("", cmsCtx),
            ]);
            const collections = rootEntries
              .filter((entry) => entry.type === "dir" && !entry.name.startsWith("."))
              .map((folder) => {
                const col = getCollection(folder.name);
                return {
                  name: col.name,
                  label: col.label ?? col.name,
                  path: col.path,
                  url: `/cms/${encodeURIComponent(col.name)}?${cmsQuery}`,
                };
              });

            return jsonToolResult({
              repository: input.repository,
              branch: input.branch ?? null,
              branches: branches.map((b) => ({
                name: b.name,
                isDefault: b.isDefault,
              })),
              collections,
            });
          } catch (cause) {
            return toolError(
              ctx,
              formatErrorMessage(cause, "Could not inspect workspace."),
              "api_error",
              "open_failed",
            );
          }
        },
      );

      server.registerTool(
        "create_content",
        {
          title: "Create Content",
          description:
            "Create a new collection entry (with frontmatter fields and body) or raw repository file.",
          inputSchema: z.object({
            ...repoSelectionFields,
            collection: z.string().trim().optional(),
            slug: slugSchema.optional(),
            folder: z.string().default(""),
            fields: z.record(z.string(), z.unknown()).default({}),
            body: z.string().default(""),
            filePath: z.string().trim().optional(),
            content: z.string().default(""),
            message: z.string().trim().optional(),
          }),
        },
        async (input, ctx) => {
          const userId = getAuthenticatedUserId(ctx);
          if (!userId) {
            return toolError(ctx, "Authentication required.", "request_error", "unauthorized");
          }

          try {
            const cmsCtx = await resolveCmsContext(
              userId,
              input.installationId,
              input.repository,
              input.branch,
            );

            if (input.collection) {
              if (!input.slug) {
                return toolError(
                  ctx,
                  "slug is required when creating a collection entry.",
                  "request_error",
                  "invalid_params",
                );
              }
              const resolvedCol = resolveCollectionOrError(ctx, input.collection);
              if ("error" in resolvedCol) {
                return resolvedCol.error;
              }
              const skipRequired = isUnderscoreFile(input.slug);
              const entrySchema = buildEntrySchema(resolvedCol.collection, {
                skipRequired,
              });
              const parsed = entrySchema.safeParse({
                ...input.fields,
                slug: input.slug,
                body: input.body,
              });
              if (!parsed.success) {
                return toolError(
                  ctx,
                  parsed.error.issues.map((i) => i.message).join("; "),
                  "request_error",
                  "validation_error",
                );
              }
              const { slug, body, ...fieldValues } = parsed.data as {
                slug: string;
                body: string;
                [key: string]: unknown;
              };
              await createCollectionEntry(
                resolvedCol.collection,
                slug,
                fieldValues,
                body,
                cmsCtx,
                input.folder,
              );
              return jsonToolResult({
                status: "created",
                kind: "entry",
                collection: resolvedCol.collection.name,
                slug,
              });
            }

            if (!input.filePath) {
              return toolError(
                ctx,
                "Provide either collection + slug or filePath.",
                "request_error",
                "invalid_params",
              );
            }

            await createFileAtPath(input.filePath, input.content, cmsCtx, {
              message: input.message,
            });
            return jsonToolResult({
              status: "created",
              kind: "file",
              filePath: input.filePath,
            });
          } catch (cause) {
            return toolError(
              ctx,
              formatErrorMessage(cause, "Could not create content."),
              "api_error",
              "create_failed",
            );
          }
        },
      );

      server.registerTool(
        "edit_content",
        {
          title: "Edit Content",
          description:
            "Update an existing collection entry (frontmatter and body) or save an existing repository file.",
          inputSchema: z.object({
            ...repoSelectionFields,
            collection: z.string().trim().optional(),
            currentSlug: z.string().trim().optional(),
            slug: slugSchema.optional(),
            folder: z.string().default(""),
            targetFolder: z.string().optional(),
            fields: z.record(z.string(), z.unknown()).default({}),
            body: z.string().default(""),
            filePath: z.string().trim().optional(),
            content: z.string().optional(),
            message: z.string().trim().optional(),
          }),
        },
        async (input, ctx) => {
          const userId = getAuthenticatedUserId(ctx);
          if (!userId) {
            return toolError(ctx, "Authentication required.", "request_error", "unauthorized");
          }

          try {
            const cmsCtx = await resolveCmsContext(
              userId,
              input.installationId,
              input.repository,
              input.branch,
            );

            if (input.collection) {
              if (!input.currentSlug) {
                return toolError(
                  ctx,
                  "currentSlug is required when editing a collection entry.",
                  "request_error",
                  "invalid_params",
                );
              }
              const nextSlug = input.slug ?? input.currentSlug;
              const resolvedCol = resolveCollectionOrError(ctx, input.collection);
              if ("error" in resolvedCol) {
                return resolvedCol.error;
              }
              const skipRequired =
                isUnderscoreFile(input.currentSlug) || isUnderscoreFile(nextSlug);
              const entrySchema = buildEntrySchema(resolvedCol.collection, {
                skipRequired,
              });
              const parsed = entrySchema.safeParse({
                ...input.fields,
                slug: nextSlug,
                body: input.body,
              });
              if (!parsed.success) {
                return toolError(
                  ctx,
                  parsed.error.issues.map((i) => i.message).join("; "),
                  "request_error",
                  "validation_error",
                );
              }
              const { slug, body, ...fieldValues } = parsed.data as {
                slug: string;
                body: string;
                [key: string]: unknown;
              };
              await updateCollectionEntry(
                resolvedCol.collection,
                input.currentSlug,
                slug,
                fieldValues,
                body,
                cmsCtx,
                input.folder,
                input.targetFolder ?? input.folder,
              );
              return jsonToolResult({
                status: "updated",
                kind: "entry",
                collection: resolvedCol.collection.name,
                slug,
              });
            }

            if (!input.filePath || input.content === undefined) {
              return toolError(
                ctx,
                "Provide collection + currentSlug or filePath + content.",
                "request_error",
                "invalid_params",
              );
            }

            const commitMessage = input.message ?? `Update ${input.filePath}`;
            await saveRepoFile(input.filePath, input.content, commitMessage, cmsCtx);
            return jsonToolResult({
              status: "updated",
              kind: "file",
              filePath: input.filePath,
            });
          } catch (cause) {
            return toolError(
              ctx,
              formatErrorMessage(cause, "Could not update content."),
              "api_error",
              "update_failed",
            );
          }
        },
      );

      server.registerTool(
        "delete_content",
        {
          title: "Delete Content",
          description:
            "Permanently delete a collection entry, repository file, or folder from the repository branch.",
          inputSchema: z.object({
            ...repoSelectionFields,
            collection: z.string().trim().optional(),
            slug: z.string().trim().optional(),
            folder: z.string().default(""),
            filePath: z.string().trim().optional(),
            folderPath: z.string().trim().optional(),
            message: z.string().trim().optional(),
          }),
          annotations: { destructiveHint: true },
        },
        async (input, ctx) => {
          const userId = getAuthenticatedUserId(ctx);
          if (!userId) {
            return toolError(ctx, "Authentication required.", "request_error", "unauthorized");
          }

          try {
            const cmsCtx = await resolveCmsContext(
              userId,
              input.installationId,
              input.repository,
              input.branch,
            );

            if (input.collection && input.slug) {
              const resolvedCol = resolveCollectionOrError(ctx, input.collection);
              if ("error" in resolvedCol) {
                return resolvedCol.error;
              }
              await deleteCollectionEntry(resolvedCol.collection, input.slug, cmsCtx, input.folder);
              return jsonToolResult({
                status: "deleted",
                kind: "entry",
                collection: resolvedCol.collection.name,
                slug: input.slug,
              });
            }

            if (input.filePath) {
              const commitMessage = input.message ?? `Delete ${input.filePath}`;
              await deleteRepoFile(input.filePath, commitMessage, cmsCtx);
              return jsonToolResult({
                status: "deleted",
                kind: "file",
                filePath: input.filePath,
              });
            }

            if (input.folderPath) {
              await deleteFolderAtPath(input.folderPath, cmsCtx, {
                message: input.message,
              });
              return jsonToolResult({
                status: "deleted",
                kind: "folder",
                folderPath: input.folderPath,
              });
            }

            return toolError(
              ctx,
              "Provide collection + slug, filePath, or folderPath to delete.",
              "request_error",
              "invalid_params",
            );
          } catch (cause) {
            if (cause instanceof FolderNotFoundError) {
              return toolError(ctx, cause.message, "tool_error", "not_found");
            }
            return toolError(
              ctx,
              formatErrorMessage(cause, "Could not delete content."),
              "api_error",
              "delete_failed",
            );
          }
        },
      );

      server.registerTool(
        "new_folder",
        {
          title: "New Folder",
          description: "Create a new folder inside a collection or at a repository directory path.",
          inputSchema: z.object({
            ...repoSelectionFields,
            name: z.string().trim().min(1),
            collection: z.string().trim().optional(),
            parentFolder: z.string().default(""),
            targetPath: z.string().default(""),
            message: z.string().trim().optional(),
          }),
        },
        async (input, ctx) => {
          const userId = getAuthenticatedUserId(ctx);
          if (!userId) {
            return toolError(ctx, "Authentication required.", "request_error", "unauthorized");
          }

          try {
            const cmsCtx = await resolveCmsContext(
              userId,
              input.installationId,
              input.repository,
              input.branch,
            );

            if (input.collection) {
              const resolvedCol = resolveCollectionOrError(ctx, input.collection);
              if ("error" in resolvedCol) {
                return resolvedCol.error;
              }
              await createCollectionFolder(
                resolvedCol.collection,
                input.parentFolder,
                input.name,
                cmsCtx,
              );
              return jsonToolResult({
                status: "created",
                kind: "folder",
                collection: resolvedCol.collection.name,
                name: input.name,
              });
            }

            await createFolderAtPath(input.targetPath, input.name, cmsCtx, {
              message: input.message,
            });
            return jsonToolResult({
              status: "created",
              kind: "folder",
              targetPath: input.targetPath,
              name: input.name,
            });
          } catch (cause) {
            return toolError(
              ctx,
              formatErrorMessage(cause, "Could not create folder."),
              "api_error",
              "create_folder_failed",
            );
          }
        },
      );
    },
    {
      serverInfo: {
        name: "lightcms-mcp",
        version: "0.1.1",
      },
      telemetry: {
        route: "mcp",
      },
    },
  );

  const requiredScopes = deps.requiredScopes ?? ["mcp:tools"];

  if (deps.getSession) {
    return withMcpAuth(
      baseHandler,
      (req, bearerToken) => verifyMcpRequest(req, bearerToken, deps.getSession),
      {
        required: true,
        requiredScopes: [...requiredScopes],
      },
    );
  }

  const resource = deps.resource ?? resolveMcpResources().apiMcp;
  return requireMcpAuth(
    getAuth(),
    (req, accessTokenClaims) => {
      const authHeader = req.headers.get("authorization") ?? "";
      const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
        ? authHeader.slice(7).trim()
        : "";
      const scopeString =
        typeof accessTokenClaims.scope === "string" ? accessTokenClaims.scope : "";
      const scopes = scopeString
        .split(/\s+/)
        .map((scope) => scope.trim())
        .filter((scope) => scope.length > 0);

      req.auth = {
        token: bearerToken,
        clientId:
          typeof accessTokenClaims.azp === "string" ? accessTokenClaims.azp : "lightcms-mcp",
        scopes: scopes.length > 0 ? scopes : [...requiredScopes],
        expiresAt: typeof accessTokenClaims.exp === "number" ? accessTokenClaims.exp : undefined,
        extra: {
          userId: typeof accessTokenClaims.sub === "string" ? accessTokenClaims.sub : undefined,
        },
      };

      return baseHandler(req);
    },
    {
      resource,
      issuer: process.env.BETTER_AUTH_URL!,
      requiredScopes,
    },
  );
}
