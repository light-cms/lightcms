import { isHttpError } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { EntryNotFoundError } from "#lib/server/cms";
import { collection } from "#lib/server/config";
import type { PageServerLoadEvent } from "./$types";

const { getConfiguredCollectionMock, getCollectionEntryMock } = vi.hoisted(() => ({
  getConfiguredCollectionMock: vi.fn(),
  getCollectionEntryMock: vi.fn(),
}));

vi.mock("#lib/server/cms-context", () => ({
  getConfiguredCollection: getConfiguredCollectionMock,
}));

vi.mock("#lib/server/cms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("#lib/server/cms")>();
  return {
    ...actual,
    getCollectionEntry: getCollectionEntryMock,
  };
});

import { load } from "./+page.server";

function createLoadEvent(slug: string) {
  return {
    locals: { session: { userId: "user-1" } },
    params: { collection: "posts", slug },
    url: new URL("https://example.com/cms/posts/test?installation=1&repository=owner/repo"),
  } as unknown as PageServerLoadEvent;
}

describe("cms collection entry load", () => {
  beforeEach(() => {
    getConfiguredCollectionMock.mockReset();
    getCollectionEntryMock.mockReset();
    getConfiguredCollectionMock.mockResolvedValue({
      collection,
      ctx: { client: {}, repository: "owner/repo" },
      query: "installation=1&repository=owner%2Frepo",
      selection: { installationId: 1, repository: "owner/repo" },
    });
  });

  it("converts EntryNotFoundError into a 404 HttpError", async () => {
    getCollectionEntryMock.mockRejectedValue(
      new EntryNotFoundError("publish-an-app-on-httpsportable-linux-apps"),
    );

    let thrown: unknown;
    try {
      await load(createLoadEvent("publish-an-app-on-httpsportable-linux-apps"));
    } catch (err) {
      thrown = err;
    }

    expect(isHttpError(thrown, 404)).toBe(true);
    expect(thrown).toMatchObject({
      status: 404,
      body: {
        message: "Entry not found: publish-an-app-on-httpsportable-linux-apps",
      },
    });
  });

  it("rethrows unexpected errors", async () => {
    getCollectionEntryMock.mockRejectedValue(new Error("GitHub Unavailable"));

    await expect(load(createLoadEvent("hello"))).rejects.toThrow("GitHub Unavailable");
  });
});
