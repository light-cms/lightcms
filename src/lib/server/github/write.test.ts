import { describe, expect, it, vi } from "vite-plus/test";
import { GitHubApiError } from "./errors";
import type { GitHubClient } from "./types";
import { createOrUpdateFile, replaceFile } from "./write";

function createHttpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

describe("createOrUpdateFile", () => {
  it("does not fall back to the default branch when GitHub returns 409 conflict", async () => {
    const getContent = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          type: "file",
          path: "content/posts/hello.md",
          sha: "stale-sha",
          encoding: "base64",
          content: Buffer.from("old", "utf8").toString("base64"),
        },
      })
      .mockResolvedValueOnce({
        data: {
          type: "file",
          path: "content/posts/hello.md",
          sha: "latest-sha",
          encoding: "base64",
          content: Buffer.from("newer", "utf8").toString("base64"),
        },
      });
    const createOrUpdateFileContents = vi
      .fn()
      .mockRejectedValueOnce(
        createHttpError(409, "content/posts/hello.md does not match stale-sha"),
      )
      .mockResolvedValueOnce({
        data: {
          commit: { sha: "commit-sha-2" },
          content: { path: "content/posts/hello.md" },
        },
      });

    const client = {
      rest: {
        repos: {
          getContent,
          createOrUpdateFileContents,
        },
      },
    } as unknown as GitHubClient;

    await expect(
      createOrUpdateFile(
        "content/posts/hello.md",
        "new content",
        "Update post",
        client,
        "owner/repo",
        "feature-branch",
      ),
    ).resolves.toMatchObject({
      commitSha: "commit-sha-2",
      usedDefaultBranch: false,
    });

    expect(createOrUpdateFileContents).toHaveBeenCalledTimes(2);
    expect(createOrUpdateFileContents).toHaveBeenCalledWith(
      expect.objectContaining({
        branch: "feature-branch",
        sha: "stale-sha",
      }),
    );
    expect(createOrUpdateFileContents).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        branch: "feature-branch",
        sha: "latest-sha",
      }),
    );
  });

  it("falls back to the default branch when GitHub returns 404 or 422", async () => {
    const getContent = vi.fn().mockRejectedValue(createHttpError(404, "Not Found"));
    const createOrUpdateFileContents = vi
      .fn()
      .mockRejectedValueOnce(createHttpError(422, "Branch not found"))
      .mockResolvedValueOnce({
        data: {
          commit: { sha: "commit-sha-1" },
          content: { path: "content/posts/hello.md" },
        },
      });

    const client = {
      rest: {
        repos: {
          getContent,
          createOrUpdateFileContents,
        },
      },
    } as unknown as GitHubClient;

    const result = await createOrUpdateFile(
      "content/posts/hello.md",
      "new content",
      "Create post",
      client,
      "owner/repo",
      "missing-branch",
    );

    expect(result).toEqual({
      commitSha: "commit-sha-1",
      path: "content/posts/hello.md",
      usedDefaultBranch: true,
    });
    expect(createOrUpdateFileContents).toHaveBeenCalledTimes(2);
    expect(createOrUpdateFileContents).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ branch: "missing-branch" }),
    );
    expect(createOrUpdateFileContents).toHaveBeenNthCalledWith(
      2,
      expect.not.objectContaining({ branch: expect.anything() }),
    );

    // Ensure GitHubApiError import stays checked for runtime type expectations.
    expect(new GitHubApiError("conflict", 409, "update", null)).toBeInstanceOf(GitHubApiError);
  });
});

describe("replaceFile", () => {
  it("creates the target file and deletes the previous file when paths differ", async () => {
    const getContent = vi
      .fn()
      .mockRejectedValueOnce(createHttpError(404, "Not Found"))
      .mockResolvedValueOnce({
        data: {
          type: "file",
          path: "content/posts/old.markdown",
          sha: "old-sha",
          encoding: "base64",
          content: Buffer.from("old", "utf8").toString("base64"),
        },
      });
    const createOrUpdateFileContents = vi.fn().mockResolvedValueOnce({
      data: {
        commit: { sha: "commit-sha-new" },
        content: { path: "content/posts/new.markdown" },
      },
    });
    const deleteFile = vi.fn().mockResolvedValueOnce({});

    const client = {
      rest: {
        repos: {
          getContent,
          createOrUpdateFileContents,
          deleteFile,
        },
      },
    } as unknown as GitHubClient;

    const result = await replaceFile(
      "content/posts/old.markdown",
      "content/posts/new.markdown",
      "updated content",
      "Update content/posts/new.markdown",
      client,
      "owner/repo",
      "main",
    );

    expect(result).toEqual({
      commitSha: "commit-sha-new",
      path: "content/posts/new.markdown",
      usedDefaultBranch: false,
    });
    expect(createOrUpdateFileContents).toHaveBeenCalledWith(
      expect.objectContaining({
        path: "content/posts/new.markdown",
        branch: "main",
      }),
    );
    expect(deleteFile).toHaveBeenCalledWith(
      expect.objectContaining({
        path: "content/posts/old.markdown",
        sha: "old-sha",
        branch: "main",
      }),
    );
  });

  it("rolls back the newly created file if deleting the previous file fails", async () => {
    const getContent = vi
      .fn()
      .mockRejectedValueOnce(createHttpError(404, "Not Found"))
      .mockResolvedValueOnce({
        data: {
          type: "file",
          path: "content/posts/old.md",
          sha: "old-sha",
          encoding: "base64",
          content: Buffer.from("old", "utf8").toString("base64"),
        },
      })
      .mockResolvedValueOnce({
        data: {
          type: "file",
          path: "content/posts/new.md",
          sha: "new-sha",
          encoding: "base64",
          content: Buffer.from("new", "utf8").toString("base64"),
        },
      });
    const createOrUpdateFileContents = vi.fn().mockResolvedValueOnce({
      data: {
        commit: { sha: "commit-sha-new" },
        content: { path: "content/posts/new.md" },
      },
    });
    const deleteFile = vi
      .fn()
      .mockRejectedValueOnce(createHttpError(500, "delete failed"))
      .mockResolvedValueOnce({});

    const client = {
      rest: {
        repos: {
          getContent,
          createOrUpdateFileContents,
          deleteFile,
        },
      },
    } as unknown as GitHubClient;

    await expect(
      replaceFile(
        "content/posts/old.md",
        "content/posts/new.md",
        "updated content",
        "Update content/posts/new.md",
        client,
        "owner/repo",
        "main",
      ),
    ).rejects.toThrow("delete failed");

    expect(deleteFile).toHaveBeenCalledTimes(2);
    expect(deleteFile).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        path: "content/posts/new.md",
        sha: "new-sha",
      }),
    );
  });
});
