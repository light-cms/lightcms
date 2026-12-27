import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { GitHubApiError } from "#lib/server/github";
import type { RequestEvent } from "./$types";

const { getCmsContextMock, saveRepoFileMock } = vi.hoisted(() => ({
  getCmsContextMock: vi.fn(),
  saveRepoFileMock: vi.fn(),
}));

vi.mock("#lib/server/session", () => ({
  getCmsContext: getCmsContextMock,
}));

vi.mock("#lib/server/cms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("#lib/server/cms")>();
  return {
    ...actual,
    saveRepoFile: saveRepoFileMock,
  };
});

import { POST } from "./+server";

function createRpcEvent(path: string, body: unknown, userId?: string): RequestEvent {
  return {
    locals: userId ? { session: { userId } } : {},
    request: new Request(`https://example.com${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ json: body }),
    }),
  } as unknown as RequestEvent;
}

describe("POST /api/rpc/cms/saveFile", () => {
  beforeEach(() => {
    getCmsContextMock.mockReset();
    saveRepoFileMock.mockReset();
    getCmsContextMock.mockResolvedValue({
      client: {},
      repository: "owner/repo",
      branch: "main",
    });
  });

  it("preserves 401 UNAUTHORIZED instead of converting it to 500", async () => {
    const response = await POST(
      createRpcEvent("/api/rpc/cms/saveFile", {
        installationId: 1,
        repository: "owner/repo",
        filePath: "content/posts/hello.md",
        content: "hello",
        frontMatter: "{}",
        frontMatterFormat: "yaml",
      }),
    );

    expect(response.status).toBe(401);
  });

  it("preserves 400 BAD_REQUEST on invalid frontMatter JSON", async () => {
    const response = await POST(
      createRpcEvent(
        "/api/rpc/cms/saveFile",
        {
          installationId: 1,
          repository: "owner/repo",
          filePath: "content/posts/hello.md",
          content: "hello",
          frontMatter: "{invalid-json",
          frontMatterFormat: "yaml",
        },
        "user-1",
      ),
    );

    expect(response.status).toBe(400);
  });

  it("returns 409 CONFLICT when saveRepoFile hits a GitHub 409 conflict", async () => {
    saveRepoFileMock.mockRejectedValue(
      new GitHubApiError("does not match stale-sha", 409, "create or update file", null),
    );

    const response = await POST(
      createRpcEvent(
        "/api/rpc/cms/saveFile",
        {
          installationId: 1,
          repository: "owner/repo",
          filePath: "content/posts/hello.md",
          content: "hello",
          frontMatter: "{}",
          frontMatterFormat: "yaml",
        },
        "user-1",
      ),
    );

    expect(response.status).toBe(409);
    const payload = await response.json();
    expect(payload.json?.code).toBe("CONFLICT");
  });
});
