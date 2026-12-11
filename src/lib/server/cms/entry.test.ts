import { describe, expect, it, vi } from "vite-plus/test";
import { collection } from "#lib/server/config";
import type { GitHubClient } from "#lib/server/github";
import { EntryNotFoundError, getCollectionEntry } from "./entry";

function githubError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

describe("getCollectionEntry", () => {
  it("falls back to supported markdown extensions on 404", async () => {
    const getContent = vi
      .fn()
      .mockRejectedValueOnce(githubError(404, "Not Found"))
      .mockResolvedValueOnce({
        data: {
          type: "file",
          path: "posts/hello.mdx",
          sha: "abc123",
          encoding: "base64",
          content: Buffer.from("---\ntitle: Hello\n---\nBody", "utf8").toString("base64"),
        },
      });
    const client = {
      rest: { repos: { getContent } },
    } as unknown as GitHubClient;

    const entry = await getCollectionEntry(collection, "hello", {
      client,
      repository: "owner/repo",
    });

    expect(entry.path).toBe("posts/hello.mdx");
    expect(entry.frontMatter.title).toBe("Hello");
    expect(getContent).toHaveBeenCalledTimes(2);
  });

  it("throws EntryNotFoundError when none of the candidate files exist", async () => {
    const getContent = vi.fn().mockRejectedValue(githubError(404, "Not Found"));
    const client = {
      rest: { repos: { getContent } },
    } as unknown as GitHubClient;

    await expect(
      getCollectionEntry(collection, "missing-slug", {
        client,
        repository: "owner/repo",
      }),
    ).rejects.toBeInstanceOf(EntryNotFoundError);
    expect(getContent).toHaveBeenCalledTimes(3);
  });

  it("rethrows non-not-found GitHub errors instead of masking them as EntryNotFoundError", async () => {
    const getContent = vi.fn().mockRejectedValue(githubError(500, "GitHub Unavailable"));
    const client = {
      rest: { repos: { getContent } },
    } as unknown as GitHubClient;

    await expect(
      getCollectionEntry(collection, "hello", {
        client,
        repository: "owner/repo",
      }),
    ).rejects.toThrow("GitHub Unavailable");
    expect(getContent).toHaveBeenCalledTimes(1);
  });
});
