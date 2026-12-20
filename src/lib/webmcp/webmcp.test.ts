import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { WebMCP } from "webmcp-types";
import {
  type CmsOrpcClient,
  type CmsPageState,
  createCmsTools,
  createEditorTools,
  createGlobalTools,
  type EditorStateSnapshot,
  registerWebMcpTools,
  setEditorUnsavedGuard,
  subscribeWebMcpLifecycle,
  WEBMCP_MAX_OUTPUT_CHARS,
} from "./index";

interface CapturedRegistration {
  tool: WebMCP.ModelContextTool;
  options?: WebMCP.ModelContextRegisterToolOptions;
}

function createMockModelContext() {
  const registrations: CapturedRegistration[] = [];
  const listeners = new Map<string, Set<EventListener>>();

  const registerTool = vi.fn(
    (tool: WebMCP.ModelContextTool, options?: WebMCP.ModelContextRegisterToolOptions) => {
      registrations.push({ tool, options });
      return Promise.resolve();
    },
  );
  const waitForToolsUntil = vi.fn();
  const addEventListener = vi.fn((type: string, listener: EventListener) => {
    const existing = listeners.get(type) ?? new Set<EventListener>();
    existing.add(listener);
    listeners.set(type, existing);
  });
  const removeEventListener = vi.fn((type: string, listener: EventListener) => {
    listeners.get(type)?.delete(listener);
  });

  const modelContext = {
    registerTool,
    waitForToolsUntil,
    addEventListener,
    removeEventListener,
  };

  return {
    modelContext,
    registrations,
    listeners,
  };
}

function getTool(registrations: CapturedRegistration[], name: string): WebMCP.ModelContextTool {
  const found = registrations.find((entry) => entry.tool.name === name);
  if (!found) {
    throw new Error(`Expected tool "${name}" to be registered`);
  }
  return found.tool;
}

describe("WebMCP registry and lifecycle", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("registers tools with an AbortController signal and aborts on cleanup", () => {
    const mock = createMockModelContext();
    vi.stubGlobal("document", { modelContext: mock.modelContext });

    const tools = createGlobalTools({
      getDocsSections: () => [],
      getLocale: () => "en",
      getCurrentSearch: () => "",
      localizePath: (path) => path,
      navigate: vi.fn(async () => {}),
    });

    const cleanup = registerWebMcpTools(tools);
    expect(mock.modelContext.registerTool).toHaveBeenCalledTimes(2);
    expect(mock.modelContext.waitForToolsUntil).toHaveBeenCalledTimes(1);

    const signal = mock.registrations[0]?.options?.signal;
    expect(signal?.aborted).toBe(false);
    cleanup();
    expect(signal?.aborted).toBe(true);
  });

  it("subscribes and unsubscribes to toolactivated and toolcancel on document.modelContext", () => {
    const mock = createMockModelContext();
    vi.stubGlobal("document", { modelContext: mock.modelContext });

    const onActivated = vi.fn();
    const onCancel = vi.fn();
    const unsubscribe = subscribeWebMcpLifecycle({ onActivated, onCancel });

    for (const listener of mock.listeners.get("toolactivated") ?? []) {
      listener({ toolName: "search_docs" } as unknown as Event);
    }
    for (const listener of mock.listeners.get("toolcancel") ?? []) {
      listener({ toolName: "search_docs" } as unknown as Event);
    }

    expect(onActivated).toHaveBeenCalledWith("search_docs");
    expect(onCancel).toHaveBeenCalledWith("search_docs");

    unsubscribe();
    expect(mock.modelContext.removeEventListener).toHaveBeenCalledTimes(2);
  });
});

describe("Global WebMCP tools (search_docs, open_page)", () => {
  let mock: ReturnType<typeof createMockModelContext>;
  let navigateMock: ReturnType<typeof vi.fn<(url: string) => Promise<void>>>;
  let clearGuard: (() => void) | null = null;

  beforeEach(() => {
    mock = createMockModelContext();
    vi.stubGlobal("document", { modelContext: mock.modelContext });
    navigateMock = vi.fn(async () => {});
  });

  afterEach(() => {
    clearGuard?.();
    clearGuard = null;
    vi.unstubAllGlobals();
  });

  it("searches preloaded docs sections, enforces budget, and suggests relaxation on 0 matches", async () => {
    const tools = createGlobalTools({
      getDocsSections: () => [
        {
          title: "Deployment",
          items: [
            {
              slug: "self-hosting-lightcms",
              title: "Self-Hosting LightCMS",
              badge: null,
              description: "Deploy LightCMS with Node or Docker.",
            },
          ],
        },
        {
          title: "Guides",
          items: [
            {
              slug: "image-handling",
              title: "Image Handling",
              badge: "new",
              description: "Optimize and upload images to your repository.",
            },
          ],
        },
      ],
      getLocale: () => "en",
      getCurrentSearch: () => "",
      localizePath: (path) => path,
      navigate: navigateMock,
    });

    registerWebMcpTools(tools);
    const searchTool = getTool(mock.registrations, "search_docs");
    expect(searchTool.annotations).toEqual({ readOnlyHint: true });

    const ac = new AbortController();
    const matched = (await searchTool.execute(
      { query: "self-hosting" },
      { signal: ac.signal },
    )) as Record<string, unknown>;
    expect(matched.total_count).toBe(1);
    expect(JSON.stringify(matched).length).toBeLessThanOrEqual(WEBMCP_MAX_OUTPUT_CHARS);

    const empty = (await searchTool.execute(
      { query: "kubernetes" },
      { signal: ac.signal },
    )) as Record<string, unknown>;
    expect(empty.total_count).toBe(0);
    expect(empty.suggestion).toBeTypeOf("string");
  });

  it("fetches /api/docs with signal when sections are not preloaded", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          sections: [
            {
              title: "Start",
              items: [
                {
                  slug: "getting-started-with-lightcms",
                  title: "Getting Started",
                  badge: null,
                  description: "Quick start guide.",
                },
              ],
            },
          ],
        }),
        { status: 200 },
      );
    });

    const tools = createGlobalTools({
      getDocsSections: () => undefined,
      getLocale: () => "fr",
      getCurrentSearch: () => "",
      localizePath: (path) => `/fr${path}`,
      navigate: navigateMock,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    registerWebMcpTools(tools);
    const searchTool = getTool(mock.registrations, "search_docs");
    const ac = new AbortController();
    const result = (await searchTool.execute(
      { query: "started" },
      { signal: ac.signal },
    )) as Record<string, unknown>;

    expect(fetchMock).toHaveBeenCalledWith("/api/docs?locale=fr", { signal: ac.signal });
    expect(result.total_count).toBe(1);
  });

  it("protects unsaved editor changes during open_page unless discard_unsaved is true", async () => {
    clearGuard = setEditorUnsavedGuard(() => true);

    const tools = createGlobalTools({
      getDocsSections: () => [],
      getLocale: () => "en",
      getCurrentSearch: () => "?installation=7&repository=acme/blog&branch=main",
      localizePath: (path) => path,
      navigate: navigateMock,
    });

    registerWebMcpTools(tools);
    const openTool = getTool(mock.registrations, "open_page");
    expect(openTool.annotations).toBeUndefined();

    const ac = new AbortController();
    const blocked = (await openTool.execute(
      { route: "docs", doc_slug: "image-handling" },
      { signal: ac.signal },
    )) as Record<string, unknown>;

    expect(blocked.code).toBe("UNSAVED_CHANGES");
    expect(navigateMock).not.toHaveBeenCalled();

    const allowed = (await openTool.execute(
      { route: "collection", collection: "posts", discard_unsaved: true },
      { signal: ac.signal },
    )) as Record<string, unknown>;

    expect(allowed.status).toBe("navigated");
    expect(navigateMock).toHaveBeenCalledWith(
      "/cms/posts?installation=7&repository=acme%2Fblog&branch=main",
    );
  });
});

describe("CMS WebMCP tools", () => {
  let mock: ReturnType<typeof createMockModelContext>;
  let navigateMock: ReturnType<typeof vi.fn<(url: string) => Promise<void>>>;
  let refreshMock: ReturnType<typeof vi.fn<() => Promise<void>>>;

  beforeEach(() => {
    mock = createMockModelContext();
    vi.stubGlobal("document", { modelContext: mock.modelContext });
    navigateMock = vi.fn(async () => {});
    refreshMock = vi.fn(async () => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function createMockClient() {
    return {
      cms: {
        listBranches: vi.fn(async () => ({
          branches: [{ name: "main", isDefault: true, protected: false }],
        })),
        listCollection: vi.fn(async () => ({
          folders: [{ name: "archive", path: "content/posts/archive" }],
          entries: [
            {
              slug: "draft-1",
              path: "content/posts/draft-1.md",
              frontMatter: { title: "Draft One" },
            },
          ],
        })),
        listTree: vi.fn(async () => ({
          currentPath: "",
          parentPath: null,
          breadcrumbs: [],
          folders: [{ name: "content", path: "content" }],
          files: [{ name: "README.md", path: "README.md", extension: "md" }],
        })),
        createBranch: vi.fn(async () => ({ branch: { name: "feature/x" } })),
        createFolder: vi.fn(async () => ({})),
        createFile: vi.fn(async () => ({})),
        moveEntry: vi.fn(async () => ({})),
        moveFile: vi.fn(async () => ({})),
        deleteEntry: vi.fn(async () => ({})),
        removeFile: vi.fn(async () => ({})),
        deleteFolder: vi.fn(async () => ({})),
      },
    };
  }

  it("returns actionable error when listing without a selected repository", async () => {
    const client = createMockClient();
    const state: CmsPageState = {
      authenticated: true,
      selection: null,
      repositories: [{ installationId: 1, fullName: "acme/site", defaultBranch: "main" }],
    };

    registerWebMcpTools(
      createCmsTools({
        getState: () => state,
        getClient: () => client as unknown as CmsOrpcClient,
        navigate: navigateMock,
        refresh: refreshMock,
      }),
    );

    const listTool = getTool(mock.registrations, "list_cms_items");
    const result = (await listTool.execute(
      { scope: "tree", path: "" },
      { signal: new AbortController().signal },
    )) as Record<string, unknown>;

    expect(result.code).toBe("NO_REPOSITORY_SELECTED");
    expect(result.retryable).toBe(true);
  });

  it("lists items, batches moves, and gates deletions with consequentialHint", async () => {
    const client = createMockClient();
    const state: CmsPageState = {
      authenticated: true,
      selection: { installationId: 9, repository: "acme/site", branch: "main" },
      defaultBranch: "main",
      collections: [{ name: "posts", label: "Posts", path: "content/posts" }],
    };

    registerWebMcpTools(
      createCmsTools({
        getState: () => state,
        getClient: () => client as unknown as CmsOrpcClient,
        navigate: navigateMock,
        refresh: refreshMock,
      }),
    );

    const listTool = getTool(mock.registrations, "list_cms_items");
    expect(listTool.annotations).toEqual({
      readOnlyHint: true,
      untrustedContentHint: true,
    });

    const listed = (await listTool.execute(
      { scope: "collection", collection: "posts" },
      { signal: new AbortController().signal },
    )) as Record<string, unknown>;
    expect(listed.total_count).toBe(2);

    const moveTool = getTool(mock.registrations, "move_cms_items");
    expect(moveTool.annotations).toBeUndefined();
    const moved = (await moveTool.execute(
      {
        destination_folder: "archive",
        items: [
          { kind: "entry", collection: "posts", path_or_slug: "draft-1" },
          { kind: "file", path_or_slug: "notes/todo.md" },
        ],
      },
      { signal: new AbortController().signal },
    )) as Record<string, unknown>;
    expect(moved.moved_count).toBe(2);
    expect(client.cms.moveEntry).toHaveBeenCalledTimes(1);
    expect(client.cms.moveFile).toHaveBeenCalledTimes(1);
    expect(refreshMock).toHaveBeenCalledTimes(1);

    const deleteTool = getTool(mock.registrations, "delete_cms_items");
    expect(deleteTool.annotations).toEqual({ consequentialHint: true });
    const deleted = (await deleteTool.execute(
      {
        items: [
          { kind: "entry", collection: "posts", path_or_slug: "draft-1", folder: "archive" },
          { kind: "folder", path_or_slug: "content/temp" },
        ],
      },
      { signal: new AbortController().signal },
    )) as Record<string, unknown>;
    expect(deleted.deleted_count).toBe(2);
    expect(client.cms.deleteEntry).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "draft-1", folder: "archive" }),
    );
    expect(client.cms.deleteFolder).toHaveBeenCalledWith(
      expect.objectContaining({ directoryPath: "content/temp" }),
    );
  });
});

describe("Editor WebMCP tools", () => {
  let mock: ReturnType<typeof createMockModelContext>;

  beforeEach(() => {
    mock = createMockModelContext();
    vi.stubGlobal("document", { modelContext: mock.modelContext });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("paginates long editor body within 1,500 chars and updates/saves cleanly", async () => {
    let snapshot: EditorStateSnapshot = {
      path: "content/posts/long.md",
      filename: "long.md",
      repository: "acme/site",
      branch: "main",
      isMarkdown: true,
      mode: "rich",
      hasUnsavedChanges: false,
      wordCount: 400,
      requiredFields: ["title"],
      frontmatter: { title: "" },
      body: "A".repeat(2200),
    };

    registerWebMcpTools(
      createEditorTools({
        isDemo: false,
        canDraftWithAi: () => true,
        getSnapshot: () => snapshot,
        applyUpdate: async (update) => {
          snapshot = {
            ...snapshot,
            frontmatter: { ...snapshot.frontmatter, ...update.frontmatter },
            mode: update.mode ?? snapshot.mode,
            body: update.body ?? snapshot.body,
            hasUnsavedChanges: true,
          };
          return snapshot;
        },
        generateDraft: async (prompt) => {
          snapshot = {
            ...snapshot,
            body: `${snapshot.body}\n${prompt}`,
            hasUnsavedChanges: true,
          };
          return { addedChars: prompt.length, snapshot };
        },
        saveEntry: async () => {
          if (!String(snapshot.frontmatter.title ?? "").trim()) {
            return { ok: false, error: "Title is required." };
          }
          snapshot = { ...snapshot, hasUnsavedChanges: false };
          return { ok: true };
        },
      }),
    );

    const getStateTool = getTool(mock.registrations, "get_editor_state");
    expect(getStateTool.annotations).toEqual({
      readOnlyHint: true,
      untrustedContentHint: true,
    });

    const page1 = (await getStateTool.execute(
      { body_offset: 0, body_limit: 900 },
      { signal: new AbortController().signal },
    )) as Record<string, unknown>;
    expect(page1.body_truncated).toBe(true);
    expect(page1.next_offset).toBe(900);
    expect(JSON.stringify(page1).length).toBeLessThanOrEqual(WEBMCP_MAX_OUTPUT_CHARS);

    const saveTool = getTool(mock.registrations, "save_editor_entry");
    expect(saveTool.annotations).toEqual({ consequentialHint: true });
    const missingTitle = (await saveTool.execute(
      {},
      { signal: new AbortController().signal },
    )) as Record<string, unknown>;
    expect(missingTitle.code).toBe("MISSING_REQUIRED_FIELD");

    const updateTool = getTool(mock.registrations, "update_editor_content");
    await updateTool.execute(
      { frontmatter: { title: "Published" }, mode: "markdown" },
      { signal: new AbortController().signal },
    );

    const saved = (await saveTool.execute({}, { signal: new AbortController().signal })) as Record<
      string,
      unknown
    >;
    expect(saved.status).toBe("saved");
    expect(saved.has_unsaved_changes).toBe(false);
  });
});

describe("schema.json and evals.json validation", () => {
  it("satisfies WebMCP budgets, annotations, and schema-code parity", () => {
    const schemaPath = resolve(process.cwd(), "schema.json");
    const evalsPath = resolve(process.cwd(), "evals.json");
    const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as {
      tools: Array<{
        name: string;
        description: string;
        inputSchema: { properties?: Record<string, { description?: string }> };
        outputSchema?: { oneOf?: unknown[]; type?: string };
        annotations?: Record<string, unknown>;
      }>;
    };
    const evals = JSON.parse(readFileSync(evalsPath, "utf8")) as Array<{
      name: string;
      messages: Array<Record<string, unknown>>;
      expectedCall: Array<Record<string, unknown>>;
    }>;

    const declaredNames = new Set<string>();
    for (const tool of schema.tools) {
      declaredNames.add(tool.name);
      expect(tool.name.length).toBeLessThanOrEqual(30);
      expect(tool.description.length).toBeLessThanOrEqual(500);

      for (const [paramName, paramDef] of Object.entries(tool.inputSchema.properties ?? {})) {
        expect(paramName.length).toBeLessThanOrEqual(30);
        if (paramDef.description) {
          expect(paramDef.description.length).toBeLessThanOrEqual(150);
        }
      }

      if (tool.annotations) {
        for (const value of Object.values(tool.annotations)) {
          expect(value).toBe(true);
        }
        if (tool.annotations.readOnlyHint) {
          expect(tool.annotations.consequentialHint).toBeUndefined();
        }
      }
    }

    const codeTools = [
      ...createGlobalTools({
        getDocsSections: () => [],
        getLocale: () => "en",
        getCurrentSearch: () => "",
        localizePath: (p) => p,
        navigate: async () => {},
      }),
      ...createCmsTools({
        getState: () => ({ selection: null }),
        getClient: () => ({}) as CmsOrpcClient,
        navigate: async () => {},
        refresh: async () => {},
      }),
      ...createEditorTools({
        canDraftWithAi: () => false,
        getSnapshot: () => ({
          path: "a.md",
          filename: "a.md",
          repository: "a/b",
          branch: "main",
          isMarkdown: true,
          mode: "rich",
          hasUnsavedChanges: false,
          wordCount: 0,
          requiredFields: [],
          frontmatter: {},
          body: "",
        }),
        applyUpdate: async () => {
          throw new Error("unused");
        },
        generateDraft: async () => {
          throw new Error("unused");
        },
        saveEntry: async () => ({ ok: true }),
      }),
    ];

    expect(new Set(codeTools.map((t) => t.name))).toEqual(declaredNames);
    expect(evals.length).toBeGreaterThanOrEqual(5);
  });
});
