import { isRedirect } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { RequestEvent } from "./$types";

const { getInstallationUrlMock, captureServerEventMock } = vi.hoisted(() => ({
  getInstallationUrlMock: vi.fn(),
  captureServerEventMock: vi.fn(),
}));

vi.mock("#lib/server/github-app", () => ({
  getGitHubApp: () => ({
    getInstallationUrl: getInstallationUrlMock,
  }),
}));

vi.mock("#lib/server/posthog", () => ({
  captureServerEvent: captureServerEventMock,
}));

import { GET } from "./+server";

function createMockEvent(session: RequestEvent["locals"]["session"]) {
  const cookiesSet = vi.fn();
  const event = {
    cookies: { set: cookiesSet },
    locals: { session },
  } as unknown as RequestEvent;

  return { event, cookiesSet };
}

describe("GET /github/install", () => {
  beforeEach(() => {
    getInstallationUrlMock.mockReset();
    captureServerEventMock.mockReset();
    process.env.GITHUB_WEBHOOK_SECRET = "test-webhook-secret";
  });

  it("redirects unauthenticated users to /auth", async () => {
    const { event } = createMockEvent(undefined);

    let thrown: unknown;
    try {
      await GET(event);
    } catch (err) {
      thrown = err;
    }

    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({ status: 302, location: "/auth" });
  });

  it("redirects authenticated users to the external GitHub installation URL", async () => {
    const installUrl = "https://github.com/apps/lightcms/installations/new?state=abc";
    getInstallationUrlMock.mockResolvedValue(installUrl);
    const { event, cookiesSet } = createMockEvent({
      userId: "user-123",
    } as NonNullable<RequestEvent["locals"]["session"]>);

    let thrown: unknown;
    try {
      await GET(event);
    } catch (err) {
      thrown = err;
    }

    expect(cookiesSet).toHaveBeenCalledWith(
      "lightcms_github_install_state",
      expect.any(String),
      expect.objectContaining({
        path: "/github/setup",
        httpOnly: true,
        sameSite: "lax",
        secure: true,
        maxAge: 600,
      }),
    );
    expect(getInstallationUrlMock).toHaveBeenCalledWith({
      state: expect.any(String),
    });
    expect(captureServerEventMock).toHaveBeenCalledWith("user-123", "github_installation_started");
    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({ status: 302, location: installUrl });
  });

  it("rejects unexpected external origins outside the GitHub allowlist", async () => {
    getInstallationUrlMock.mockResolvedValue("https://evil.example.com/install");
    const { event } = createMockEvent({
      userId: "user-123",
    } as NonNullable<RequestEvent["locals"]["session"]>);

    await expect(GET(event)).rejects.toThrow(/redirect_external_not_in_allowlist/);
  });
});
