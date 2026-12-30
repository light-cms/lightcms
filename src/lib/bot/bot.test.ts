import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { CONTENT_EXTENSIONS, CONTENT_LABEL, REVIEW_MARKER } from "./constants";
import { isContentPath } from "./content";
import { handleInstallation } from "./handlers/installation";
import { handlePullRequest, __testing as prTesting } from "./handlers/pull-request";
import { handlePush, __testing as pushTesting } from "./handlers/push";

const { dbDeleteMock, dbWhereMock } = vi.hoisted(() => ({
  dbDeleteMock: vi.fn(),
  dbWhereMock: vi.fn(),
}));

vi.mock("#lib/server/db", () => ({
  db: { delete: dbDeleteMock },
}));

vi.mock("#lib/server/db/github.schema", () => ({
  githubInstallation: { installationId: "installationId" },
}));

function createMockLog() {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  };
}

describe("bot content helpers", () => {
  it("recognizes all supported CMS content extensions", () => {
    expect(CONTENT_EXTENSIONS).toEqual([".md", ".smd", ".mdx", ".markdown"]);
    expect(isContentPath("content/posts/hello.md")).toBe(true);
    expect(isContentPath("content/posts/hello.MDX")).toBe(true);
    expect(isContentPath("content/posts/hello.markdown")).toBe(true);
    expect(isContentPath("content/devlogs/hello.smd")).toBe(true);
    expect(isContentPath("src/index.ts")).toBe(false);
  });
});

describe("handlePullRequest", () => {
  it("skips pull requests triggered by bots", async () => {
    const paginate = vi.fn();
    const context = {
      isBot: true,
      payload: {
        action: "opened",
        pull_request: { number: 1, user: { type: "User" } },
      },
      octokit: { paginate },
      log: createMockLog(),
    };

    await handlePullRequest(context as never);
    expect(paginate).not.toHaveBeenCalled();
  });

  it("paginates files/comments/labels and updates an existing bot review comment", async () => {
    const listFiles = vi.fn();
    const listComments = vi.fn();
    const listLabelsOnIssue = vi.fn();
    const updateComment = vi.fn().mockResolvedValue(undefined);
    const createComment = vi.fn().mockResolvedValue(undefined);
    const addLabels = vi.fn().mockResolvedValue(undefined);

    const paginate = vi.fn(async (endpoint: unknown) => {
      if (endpoint === listFiles) {
        return [
          { filename: "src/app.ts", status: "modified", changes: 2 },
          { filename: "content/posts/guide.mdx", status: "added", changes: 10 },
        ];
      }
      if (endpoint === listComments) {
        return [
          {
            id: 99,
            user: { type: "Bot" },
            body: `## 📝 ${REVIEW_MARKER}\nold`,
          },
        ];
      }
      if (endpoint === listLabelsOnIssue) {
        return [{ name: CONTENT_LABEL }];
      }
      return [];
    });

    const context = {
      isBot: false,
      payload: {
        action: "synchronize",
        repository: { owner: { login: "acme" }, name: "docs" },
        pull_request: { number: 42, user: { type: "User" } },
      },
      octokit: {
        paginate,
        rest: {
          pulls: { listFiles },
          issues: {
            listComments,
            listLabelsOnIssue,
            updateComment,
            createComment,
            addLabels,
          },
        },
      },
      log: createMockLog(),
    };

    await handlePullRequest(context as never);

    expect(paginate).toHaveBeenCalledTimes(3);
    expect(updateComment).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: "acme",
        repo: "docs",
        comment_id: 99,
      }),
    );
    expect(createComment).not.toHaveBeenCalled();
    expect(addLabels).not.toHaveBeenCalled();
  });

  it("creates a new review comment and adds the content label when missing", async () => {
    const listFiles = vi.fn();
    const listComments = vi.fn();
    const listLabelsOnIssue = vi.fn();
    const createComment = vi.fn().mockResolvedValue(undefined);
    const addLabels = vi.fn().mockResolvedValue(undefined);

    const paginate = vi.fn(async (endpoint: unknown) => {
      if (endpoint === listFiles) {
        return [{ filename: "content/posts/first.md", status: "added", changes: 1 }];
      }
      return [];
    });

    const context = {
      isBot: false,
      payload: {
        action: "opened",
        repository: { owner: { login: "acme" }, name: "docs" },
        pull_request: { number: 7, user: { type: "User" } },
      },
      octokit: {
        paginate,
        rest: {
          pulls: { listFiles },
          issues: {
            listComments,
            listLabelsOnIssue,
            updateComment: vi.fn(),
            createComment,
            addLabels,
          },
        },
      },
      log: createMockLog(),
    };

    await handlePullRequest(context as never);

    expect(createComment).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: "acme",
        repo: "docs",
        issue_number: 7,
      }),
    );
    expect(addLabels).toHaveBeenCalledWith({
      owner: "acme",
      repo: "docs",
      issue_number: 7,
      labels: [CONTENT_LABEL],
    });
    expect(prTesting.toContentFiles([{ filename: "a.md" }, { filename: "b.js" }])).toHaveLength(1);
  });
});

describe("handlePush", () => {
  it("subtracts removed files when collecting pushed content paths", () => {
    const paths = pushTesting.collectContentPaths({
      payload: {
        commits: [
          { added: ["posts/a.md", "posts/b.md"], modified: [], removed: [] },
          { added: [], modified: ["posts/c.mdx"], removed: ["posts/a.md"] },
        ],
      },
    } as never);

    expect(paths).toEqual(["posts/b.md", "posts/c.mdx"]);
  });

  it("validates YAML, TOML, horizontal rules, and .smd frontmatter accurately", () => {
    expect(pushTesting.hasUnclosedFrontMatter("---\ntitle: Hi\n---\nBody")).toBe(false);
    expect(pushTesting.hasUnclosedFrontMatter("+++\ntitle = 'Hi'\n+++\nBody")).toBe(false);
    expect(pushTesting.hasUnclosedFrontMatter("---\ntitle: Hi\nBody")).toBe(true);
    expect(pushTesting.hasUnclosedFrontMatter("+++\ntitle = 'Hi'\nBody")).toBe(true);
    // Horizontal rule inside body without frontmatter should not trigger an error
    expect(pushTesting.hasUnclosedFrontMatter("# Heading\n\n---\n\nText")).toBe(false);
    // Frontmatter unclosed even when a markdown hr appears inline without line-start match
    expect(pushTesting.hasUnclosedFrontMatter("----\nHeading")).toBe(false);

    expect(
      pushTesting.validateFrontMatterSyntax("posts/bad.md", "---\ntitle: [unclosed\n---\nBody"),
    ).toContain("Invalid frontmatter in posts/bad.md");
    expect(
      pushTesting.validateFrontMatterSyntax("devlogs/ok.smd", '---\n.title = "Zine",\n---\nBody'),
    ).toBeUndefined();
  });

  it("reports commit status on default branch content pushes and ignores 403 status permission errors", async () => {
    const createCommitStatus = vi.fn().mockRejectedValueOnce({ status: 403 });
    const getContent = vi.fn().mockResolvedValue({
      data: {
        type: "file",
        content: Buffer.from("---\ntitle: Valid\n---\nHello\n", "utf-8").toString("base64"),
      },
    });
    const log = createMockLog();

    await handlePush({
      payload: {
        ref: "refs/heads/main",
        repository: {
          name: "site",
          default_branch: "main",
          owner: { login: "acme" },
        },
        sender: { login: "editor" },
        head_commit: { id: "abc123" },
        commits: [{ added: ["posts/hello.md"], modified: [], removed: [] }],
      },
      octokit: {
        rest: {
          repos: { getContent, createCommitStatus },
        },
      },
      log,
    } as never);

    expect(getContent).toHaveBeenCalledWith({
      owner: "acme",
      repo: "site",
      path: "posts/hello.md",
      ref: "abc123",
    });
    expect(createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        state: "success",
        sha: "abc123",
      }),
    );
    expect(log.warn).toHaveBeenCalled();
  });
});

describe("handleInstallation", () => {
  beforeEach(() => {
    dbDeleteMock.mockReset().mockReturnValue({ where: dbWhereMock });
    dbWhereMock.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("cleans up deleted installation rows when DATABASE_URL is configured", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://user:pass@localhost:5432/lightcms");
    const log = createMockLog();

    await handleInstallation({
      payload: {
        action: "deleted",
        installation: { id: 555, account: { login: "acme" } },
      },
      log,
    } as never);

    expect(dbDeleteMock).toHaveBeenCalledTimes(1);
    expect(dbWhereMock).toHaveBeenCalledTimes(1);
    expect(log.info).toHaveBeenCalled();
  });

  it("skips database cleanup when DATABASE_URL is unset", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const log = createMockLog();

    await handleInstallation({
      payload: {
        action: "deleted",
        installation: { id: 555, account: { login: "acme" } },
      },
      log,
    } as never);

    expect(dbDeleteMock).not.toHaveBeenCalled();
    expect(log.info).toHaveBeenCalled();
  });
});
