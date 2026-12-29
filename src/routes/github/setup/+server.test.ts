import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { RequestEvent } from "./$types";

const {
  canClientAdministerInstallationMock,
  canUserAdministerInstallationMock,
  captureServerEventMock,
  exchangeInstallationOAuthCodeMock,
  getInstallationMock,
  insertMock,
  insertValuesMock,
  onConflictDoUpdateMock,
  verifyGitHubInstallStateMock,
} = vi.hoisted(() => ({
  canClientAdministerInstallationMock: vi.fn(),
  canUserAdministerInstallationMock: vi.fn(),
  captureServerEventMock: vi.fn(),
  exchangeInstallationOAuthCodeMock: vi.fn(),
  getInstallationMock: vi.fn(),
  insertMock: vi.fn(),
  insertValuesMock: vi.fn(),
  onConflictDoUpdateMock: vi.fn(),
  verifyGitHubInstallStateMock: vi.fn(),
}));

vi.mock("#lib/server/db", () => ({
  db: { insert: insertMock },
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

vi.mock("#lib/server/github-install-state", () => ({
  verifyGitHubInstallState: verifyGitHubInstallStateMock,
}));

vi.mock("#lib/server/github-user-access", () => ({
  canClientAdministerInstallation: canClientAdministerInstallationMock,
  canUserAdministerInstallation: canUserAdministerInstallationMock,
  exchangeInstallationOAuthCode: exchangeInstallationOAuthCodeMock,
  getAccountLogin: (account: { login?: string }) => account.login ?? "",
}));

vi.mock("#lib/server/posthog", () => ({
  captureServerEvent: captureServerEventMock,
}));

import { GET } from "./+server";

function createMockEvent(
  searchParams: Record<string, string> = { installation_id: "123" },
  session: RequestEvent["locals"]["session"] = {
    userId: "user-123",
  } as NonNullable<RequestEvent["locals"]["session"]>,
) {
  const cookies = {
    get: vi.fn(() => "signed-state"),
    delete: vi.fn(),
  };
  const url = new URL("https://lightcms.example/github/setup");
  for (const [key, value] of Object.entries(searchParams)) {
    url.searchParams.set(key, value);
  }

  return {
    event: {
      cookies,
      locals: { session },
      url,
    } as unknown as RequestEvent,
    cookies,
  };
}

describe("GET /github/setup", () => {
  beforeEach(() => {
    canClientAdministerInstallationMock.mockReset().mockResolvedValue(false);
    canUserAdministerInstallationMock.mockReset().mockResolvedValue(false);
    captureServerEventMock.mockReset();
    exchangeInstallationOAuthCodeMock.mockReset().mockResolvedValue({ status: "unavailable" });
    getInstallationMock.mockReset().mockResolvedValue({
      data: { account: { login: "lightcms" } },
    });
    insertMock.mockReset().mockReturnValue({ values: insertValuesMock });
    insertValuesMock.mockReset().mockReturnValue({
      onConflictDoUpdate: onConflictDoUpdateMock,
    });
    onConflictDoUpdateMock.mockReset().mockResolvedValue(undefined);
    verifyGitHubInstallStateMock.mockReset().mockResolvedValue(true);
    process.env.GITHUB_WEBHOOK_SECRET = "test-webhook-secret";
  });

  it("redirects unauthenticated users to sign in while preserving valid installation ID", async () => {
    const { event } = createMockEvent(
      { installation_id: "123" },
      null as unknown as RequestEvent["locals"]["session"],
    );

    await expect(GET(event)).rejects.toMatchObject({
      status: 302,
      location: "/auth?next=%2Fgithub%2Fsetup%3Finstallation_id%3D123",
    });
  });

  it("redirects unauthenticated users without a valid installation ID to /auth", async () => {
    const { event } = createMockEvent({}, null as unknown as RequestEvent["locals"]["session"]);

    await expect(GET(event)).rejects.toMatchObject({
      status: 302,
      location: "/auth",
    });
  });

  it.each([undefined, "abc", "0", "-2", "1.5", "9007199254740992"])(
    "rejects invalid installation ID %s",
    async (installationId) => {
      const searchParams: Record<string, string> = {};
      if (installationId !== undefined) {
        searchParams.installation_id = installationId;
      }
      const { event } = createMockEvent(searchParams);

      await expect(GET(event)).rejects.toMatchObject({
        status: 400,
        body: { message: "A valid GitHub installation ID is required." },
      });
      expect(canUserAdministerInstallationMock).not.toHaveBeenCalled();
      expect(getInstallationMock).not.toHaveBeenCalled();
    },
  );

  it("records a valid installation and redirects to the CMS", async () => {
    const { event, cookies } = createMockEvent({ installation_id: "123" });

    await expect(GET(event)).rejects.toMatchObject({
      status: 303,
      location: "/cms",
    });

    expect(cookies.delete).toHaveBeenCalledWith("lightcms_github_install_state", {
      path: "/github/setup",
    });
    expect(getInstallationMock).toHaveBeenCalledWith({ installation_id: 123 });
    expect(insertMock).toHaveBeenCalled();
    expect(insertValuesMock).toHaveBeenCalledWith({
      userId: "user-123",
      installationId: 123,
      accountLogin: "lightcms",
    });
    expect(onConflictDoUpdateMock).toHaveBeenCalled();
    expect(captureServerEventMock).toHaveBeenCalledWith(
      "user-123",
      "github_installation_completed",
    );
  });

  it("authorizes setup using GitHub OAuth code exchanged during installation", async () => {
    verifyGitHubInstallStateMock.mockResolvedValue(false);
    const mockClient = { rest: {} };
    exchangeInstallationOAuthCodeMock.mockResolvedValue({
      status: "authorized",
      githubAccountId: "42",
      client: mockClient,
    });
    canClientAdministerInstallationMock.mockResolvedValue(true);

    const { event } = createMockEvent({
      installation_id: "123",
      setup_action: "install",
      code: "oauth-code-123",
    });

    await expect(GET(event)).rejects.toMatchObject({
      status: 303,
      location: "/cms",
    });
    expect(exchangeInstallationOAuthCodeMock).toHaveBeenCalledWith("user-123", "oauth-code-123");
    expect(canClientAdministerInstallationMock).toHaveBeenCalledWith(mockClient, "42", 123);
    expect(insertMock).toHaveBeenCalled();
  });

  it("rejects setup when installation OAuth code belongs to another user and state is invalid", async () => {
    verifyGitHubInstallStateMock.mockResolvedValue(false);
    exchangeInstallationOAuthCodeMock.mockResolvedValue({ status: "conflict" });

    const { event } = createMockEvent({
      installation_id: "123",
      code: "oauth-code-123",
    });

    await expect(GET(event)).rejects.toMatchObject({
      status: 403,
    });
    expect(getInstallationMock).not.toHaveBeenCalled();
  });

  it("returns a forbidden error when the user cannot administer the installation", async () => {
    verifyGitHubInstallStateMock.mockResolvedValue(false);
    canUserAdministerInstallationMock.mockResolvedValue(false);
    const { event } = createMockEvent({
      installation_id: "123",
      state: "invalid-state",
    });

    await expect(GET(event)).rejects.toMatchObject({
      status: 403,
    });
    expect(getInstallationMock).not.toHaveBeenCalled();
  });

  it("redirects installation access requests without recording an installation", async () => {
    const { event } = createMockEvent({ setup_action: "request" });

    await expect(GET(event)).rejects.toMatchObject({
      status: 303,
      location: "/cms",
    });
    expect(getInstallationMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("converts GitHub API failures into an internal server error", async () => {
    getInstallationMock.mockRejectedValue(new Error("upstream failure"));
    const { event } = createMockEvent({ installation_id: "123" });

    await expect(GET(event)).rejects.toMatchObject({
      status: 500,
      body: {
        message:
          "GitHub installation setup failed. Verify the GitHub App configuration and try again.",
      },
    });
  });
});
