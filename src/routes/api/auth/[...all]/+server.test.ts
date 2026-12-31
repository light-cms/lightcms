import { isRedirect } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { RequestEvent } from "./$types";

const { authHandlerMock, getAuthMock, svelteKitHandlerMock } = vi.hoisted(() => {
  const authHandlerMock = vi.fn();
  const svelteKitHandlerMock = vi.fn();
  const getAuthMock = vi.fn(() => ({ id: "auth-instance" }));
  return { authHandlerMock, getAuthMock, svelteKitHandlerMock };
});

vi.mock("better-auth/svelte-kit", () => ({
  toSvelteKitHandler: (auth: unknown) => {
    svelteKitHandlerMock(auth);
    return authHandlerMock;
  },
}));

vi.mock("#lib/server/auth", () => ({
  getAuth: getAuthMock,
}));

import { GET, POST } from "./+server";

function createMockEvent(requestUrl: string, method = "GET"): RequestEvent {
  return {
    request: new Request(requestUrl, { method }),
    url: new URL(requestUrl),
  } as unknown as RequestEvent;
}

describe("/api/auth/[...all]", () => {
  beforeEach(() => {
    authHandlerMock.mockReset().mockResolvedValue(new Response("ok", { status: 200 }));
    getAuthMock.mockClear();
    svelteKitHandlerMock.mockClear();
  });

  it("redirects GitHub App installation callbacks with installation_id to /github/setup", async () => {
    const event = createMockEvent(
      "https://www.lightcms.me/api/auth/callback/github?code=gh-code&installation_id=12345&setup_action=install&state=custom-install-state",
    );

    let thrown: unknown;
    try {
      await GET(event);
    } catch (err) {
      thrown = err;
    }

    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({
      status: 302,
      location:
        "/github/setup?code=gh-code&installation_id=12345&setup_action=install&state=custom-install-state",
    });
    expect(authHandlerMock).not.toHaveBeenCalled();
  });

  it("redirects GitHub App update callbacks with trailing slash and setup_action to /github/setup", async () => {
    const event = createMockEvent(
      "https://www.lightcms.me/api/auth/callback/github/?setup_action=request&state=custom-state",
    );

    let thrown: unknown;
    try {
      await GET(event);
    } catch (err) {
      thrown = err;
    }

    expect(isRedirect(thrown)).toBe(true);
    expect(thrown).toMatchObject({
      status: 302,
      location: "/github/setup?setup_action=request&state=custom-state",
    });
    expect(authHandlerMock).not.toHaveBeenCalled();
  });

  it("forwards regular Better Auth GitHub OAuth callbacks to Better Auth", async () => {
    const event = createMockEvent(
      "https://www.lightcms.me/api/auth/callback/github?code=oauth-code&state=ba-state",
    );

    const response = await GET(event);

    expect(response.status).toBe(200);
    expect(getAuthMock).toHaveBeenCalledTimes(1);
    expect(svelteKitHandlerMock).toHaveBeenCalledWith({ id: "auth-instance" });
    expect(authHandlerMock).toHaveBeenCalledWith(event);
  });

  it("does not intercept non-callback auth routes even if installation_id is present", async () => {
    const event = createMockEvent(
      "https://www.lightcms.me/api/auth/get-session?installation_id=12345",
    );

    const response = await GET(event);

    expect(response.status).toBe(200);
    expect(authHandlerMock).toHaveBeenCalledWith(event);
  });

  it("forwards POST requests directly to Better Auth", async () => {
    const event = createMockEvent("https://www.lightcms.me/api/auth/sign-in/social", "POST");

    const response = await POST(event);

    expect(response.status).toBe(200);
    expect(authHandlerMock).toHaveBeenCalledWith(event);
  });
});
