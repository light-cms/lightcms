import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const {
  accountFindFirstMock,
  createTokenMock,
  getAccessTokenMock,
  getAuthenticatedMock,
  getInstallationMock,
  getMembershipMock,
  githubInstallationFindFirstMock,
  insertMock,
  insertValuesMock,
  paginateMock,
  updateMock,
  updateSetMock,
  updateWhereMock,
  userFindFirstMock,
} = vi.hoisted(() => ({
  accountFindFirstMock: vi.fn(),
  createTokenMock: vi.fn(),
  getAccessTokenMock: vi.fn(),
  getAuthenticatedMock: vi.fn(),
  getInstallationMock: vi.fn(),
  getMembershipMock: vi.fn(),
  githubInstallationFindFirstMock: vi.fn(),
  insertMock: vi.fn(),
  insertValuesMock: vi.fn(),
  paginateMock: vi.fn(),
  updateMock: vi.fn(),
  updateSetMock: vi.fn(),
  updateWhereMock: vi.fn(),
  userFindFirstMock: vi.fn(),
}));

vi.mock("octokit", () => ({
  Octokit: class {
    paginate = paginateMock;
    rest = {
      apps: { listInstallationsForAuthenticatedUser: vi.fn() },
      users: { getAuthenticated: getAuthenticatedMock },
      orgs: { getMembershipForAuthenticatedUser: getMembershipMock },
    };
  },
}));

vi.mock("#lib/server/auth", () => ({
  getAuth: () => ({
    api: { getAccessToken: getAccessTokenMock },
  }),
}));

vi.mock("#lib/server/db", () => ({
  db: {
    query: {
      account: { findFirst: accountFindFirstMock },
      githubInstallation: { findFirst: githubInstallationFindFirstMock },
      user: { findFirst: userFindFirstMock },
    },
    insert: insertMock,
    update: updateMock,
  },
}));

vi.mock("#lib/server/db/auth.schema", () => ({
  account: {
    id: "id",
    userId: "userId",
    providerId: "providerId",
    accountId: "accountId",
  },
  user: {
    id: "id",
    image: "image",
  },
}));

vi.mock("#lib/server/db/github.schema", () => ({
  githubInstallation: {
    userId: "userId",
    installationId: "installationId",
  },
}));

vi.mock("#lib/server/github-app", () => ({
  getGitHubApp: () => ({
    octokit: { rest: { apps: { getInstallation: getInstallationMock } } },
    oauth: { createToken: createTokenMock },
  }),
}));

import {
  canUserAdministerInstallation,
  exchangeInstallationOAuthCode,
  getUserGitHubAvatar,
} from "./github-user-access";

describe("canUserAdministerInstallation", () => {
  beforeEach(() => {
    accountFindFirstMock.mockReset().mockResolvedValue(undefined);
    createTokenMock.mockReset();
    getAccessTokenMock.mockReset().mockRejectedValue(new Error("no token"));
    getAuthenticatedMock.mockReset();
    getInstallationMock.mockReset().mockRejectedValue(new Error("not found"));
    getMembershipMock.mockReset();
    githubInstallationFindFirstMock.mockReset().mockResolvedValue(undefined);
    insertMock.mockReset().mockReturnValue({ values: insertValuesMock });
    insertValuesMock.mockReset().mockResolvedValue(undefined);
    paginateMock.mockReset().mockResolvedValue([]);
    updateMock.mockReset().mockReturnValue({ set: updateSetMock });
    updateSetMock.mockReset().mockReturnValue({ where: updateWhereMock });
    updateWhereMock.mockReset().mockResolvedValue(undefined);
    userFindFirstMock.mockReset().mockResolvedValue(undefined);
  });

  it("allows updating an installation already linked to the user", async () => {
    githubInstallationFindFirstMock.mockResolvedValue({ installationId: 123 });

    await expect(canUserAdministerInstallation("user-1", 123)).resolves.toBe(true);
    expect(accountFindFirstMock).not.toHaveBeenCalled();
    expect(getInstallationMock).not.toHaveBeenCalled();
  });

  it("allows a personal installation matching the user's GitHub accountId even without a valid access token", async () => {
    accountFindFirstMock.mockResolvedValue({
      id: "ba-account-1",
      accountId: "42",
      accessToken: null,
    });
    getInstallationMock.mockResolvedValue({
      data: {
        target_type: "User",
        account: { id: 42, login: "octocat" },
      },
    });

    await expect(canUserAdministerInstallation("user-1", 123)).resolves.toBe(true);
    expect(paginateMock).not.toHaveBeenCalled();
  });

  it("refreshes and uses the user access token for organization installations", async () => {
    accountFindFirstMock.mockResolvedValue({
      id: "ba-account-1",
      accountId: "42",
      accessToken: "stale-token",
    });
    getInstallationMock.mockResolvedValue({
      data: {
        target_type: "Organization",
        account: { id: 99, login: "light-cms" },
      },
    });
    getAccessTokenMock.mockResolvedValue({ accessToken: "fresh-token" });
    paginateMock.mockResolvedValue([
      { id: 123, target_type: "Organization", account: { login: "light-cms" } },
    ]);
    getMembershipMock.mockResolvedValue({
      data: { state: "active", role: "admin" },
    });

    await expect(canUserAdministerInstallation("user-1", 123)).resolves.toBe(true);
    expect(getAccessTokenMock).toHaveBeenCalledWith({
      body: { accountId: "ba-account-1", userId: "user-1" },
    });
  });

  it("returns false when the user has neither an existing installation nor a linked GitHub account", async () => {
    await expect(canUserAdministerInstallation("user-1", 123)).resolves.toBe(false);
  });

  it("returns false when the personal installation belongs to a different GitHub user", async () => {
    accountFindFirstMock.mockResolvedValue({
      id: "ba-account-1",
      accountId: "42",
      accessToken: "token",
    });
    getInstallationMock.mockResolvedValue({
      data: {
        target_type: "User",
        account: { id: 999, login: "other-user" },
      },
    });
    paginateMock.mockResolvedValue([
      { id: 123, target_type: "User", account: { login: "other-user" } },
    ]);
    getAuthenticatedMock.mockResolvedValue({ data: { login: "octocat" } });

    await expect(canUserAdministerInstallation("user-1", 123)).resolves.toBe(false);
  });
});

describe("exchangeInstallationOAuthCode", () => {
  beforeEach(() => {
    accountFindFirstMock.mockReset().mockResolvedValue(undefined);
    createTokenMock.mockReset();
    getAuthenticatedMock.mockReset();
    insertMock.mockReset().mockReturnValue({ values: insertValuesMock });
    insertValuesMock.mockReset().mockResolvedValue(undefined);
    updateMock.mockReset().mockReturnValue({ set: updateSetMock });
    updateSetMock.mockReset().mockReturnValue({ where: updateWhereMock });
    updateWhereMock.mockReset().mockResolvedValue(undefined);
  });

  it("exchanges the installation OAuth code, links the GitHub account, and syncs user.image", async () => {
    createTokenMock.mockResolvedValue({
      authentication: { token: "ghu_fresh" },
    });
    getAuthenticatedMock.mockResolvedValue({
      data: {
        id: 583231,
        avatar_url: "https://avatars.githubusercontent.com/u/583231?v=4",
      },
    });

    const result = await exchangeInstallationOAuthCode("user-1", "oauth-code-123");

    expect(createTokenMock).toHaveBeenCalledWith({ code: "oauth-code-123" });
    expect(insertMock).toHaveBeenCalled();
    expect(insertValuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: "583231",
        providerId: "github",
        userId: "user-1",
        accessToken: "ghu_fresh",
      }),
    );
    expect(updateSetMock).toHaveBeenCalledWith({
      image: "https://avatars.githubusercontent.com/u/583231?v=4",
    });
    expect(result).toMatchObject({
      status: "authorized",
      githubAccountId: "583231",
    });
  });

  it("returns conflict when the GitHub account is already linked to another user", async () => {
    createTokenMock.mockResolvedValue({
      authentication: { token: "ghu_fresh" },
    });
    getAuthenticatedMock.mockResolvedValue({
      data: {
        id: 583231,
        avatar_url: "https://avatars.githubusercontent.com/u/583231?v=4",
      },
    });
    accountFindFirstMock.mockResolvedValueOnce({
      id: "acc-other",
      userId: "other-user",
    });

    const result = await exchangeInstallationOAuthCode("user-1", "oauth-code-123");

    expect(result).toEqual({ status: "conflict" });
    expect(insertMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });
});

describe("getUserGitHubAvatar", () => {
  beforeEach(() => {
    accountFindFirstMock.mockReset().mockResolvedValue(undefined);
    getAccessTokenMock.mockReset().mockRejectedValue(new Error("no token"));
    getAuthenticatedMock.mockReset();
    updateMock.mockReset().mockReturnValue({ set: updateSetMock });
    updateSetMock.mockReset().mockReturnValue({ where: updateWhereMock });
    updateWhereMock.mockReset().mockResolvedValue(undefined);
    userFindFirstMock.mockReset().mockResolvedValue(undefined);
  });

  it("fetches the original GitHub avatar via the authenticated user endpoint and syncs user.image", async () => {
    userFindFirstMock.mockResolvedValue({ image: null });
    accountFindFirstMock.mockResolvedValue({
      id: "ba-account-1",
      accountId: "583231",
      accessToken: "gho_token",
    });
    getAccessTokenMock.mockResolvedValue({ accessToken: "gho_fresh" });
    getAuthenticatedMock.mockResolvedValue({
      data: {
        avatar_url: "https://avatars.githubusercontent.com/u/583231?v=4",
      },
    });

    await expect(getUserGitHubAvatar("user-1")).resolves.toBe(
      "https://avatars.githubusercontent.com/u/583231?v=4",
    );
    expect(updateSetMock).toHaveBeenCalledWith({
      image: "https://avatars.githubusercontent.com/u/583231?v=4",
    });
  });

  it("falls back to the canonical GitHub avatar URL when no access token is available", async () => {
    userFindFirstMock.mockResolvedValue({ image: null });
    accountFindFirstMock.mockResolvedValue({
      id: "ba-account-1",
      accountId: "583231",
      accessToken: null,
    });

    await expect(getUserGitHubAvatar("user-1")).resolves.toBe(
      "https://avatars.githubusercontent.com/u/583231",
    );
  });

  it("falls back to user.image when no GitHub account is linked", async () => {
    userFindFirstMock.mockResolvedValue({
      image: "https://example.com/custom-avatar.png",
    });

    await expect(getUserGitHubAvatar("user-1")).resolves.toBe(
      "https://example.com/custom-avatar.png",
    );
  });
});
