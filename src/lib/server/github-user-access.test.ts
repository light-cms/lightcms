import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const {
  accountFindFirstMock,
  getAccessTokenMock,
  getAuthenticatedMock,
  getInstallationMock,
  getMembershipMock,
  githubInstallationFindFirstMock,
  paginateMock,
} = vi.hoisted(() => ({
  accountFindFirstMock: vi.fn(),
  getAccessTokenMock: vi.fn(),
  getAuthenticatedMock: vi.fn(),
  getInstallationMock: vi.fn(),
  getMembershipMock: vi.fn(),
  githubInstallationFindFirstMock: vi.fn(),
  paginateMock: vi.fn(),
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
    },
  },
}));

vi.mock("#lib/server/db/auth.schema", () => ({
  account: {
    userId: "userId",
    providerId: "providerId",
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
  }),
}));

import { canUserAdministerInstallation } from "./github-user-access";

describe("canUserAdministerInstallation", () => {
  beforeEach(() => {
    accountFindFirstMock.mockReset().mockResolvedValue(undefined);
    getAccessTokenMock.mockReset().mockRejectedValue(new Error("no token"));
    getAuthenticatedMock.mockReset();
    getInstallationMock.mockReset().mockRejectedValue(new Error("not found"));
    getMembershipMock.mockReset();
    githubInstallationFindFirstMock.mockReset().mockResolvedValue(undefined);
    paginateMock.mockReset().mockResolvedValue([]);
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
