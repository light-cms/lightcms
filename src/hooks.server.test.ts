import type { RequestEvent } from "@sveltejs/kit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const {
  captureExceptionImmediateMock,
  enrichCurrentSpanMock,
  getContextMock,
  getSessionMock,
  withContextMock,
} = vi.hoisted(() => ({
  captureExceptionImmediateMock: vi.fn(),
  enrichCurrentSpanMock: vi.fn(),
  getContextMock: vi.fn(),
  getSessionMock: vi.fn(),
  withContextMock: vi.fn(),
}));

vi.mock("$app/env", () => ({
  browser: false,
  building: false,
  dev: false,
}));

vi.mock("posthog-node/otel", () => ({
  enrichCurrentSpan: enrichCurrentSpanMock,
}));

vi.mock("#lib/server/ai-observability", () => ({
  ensureServerObservability: vi.fn(),
}));

vi.mock("#lib/server/auth", () => ({
  getAuth: () => ({
    api: {
      getSession: getSessionMock,
    },
  }),
}));

vi.mock("#lib/server/posthog", () => ({
  getServerPostHogConfig: () => ({
    apiKey: "phc_test_key",
    host: "https://us.i.posthog.com",
    uiHost: "https://us.posthog.com",
  }),
  posthog: {
    getContext: getContextMock,
    withContext: withContextMock,
    captureExceptionImmediate: captureExceptionImmediateMock,
  },
}));

import { handle, handleError } from "./hooks.server";

function createEvent(url: string, headers: Record<string, string> = {}, method = "GET") {
  return {
    request: new Request(url, { method, headers }),
    url: new URL(url),
    locals: {},
    getClientAddress: () => "203.0.113.10",
    tracing: {
      enabled: true,
      root: {
        spanContext: () => ({
          traceId: "12345678901234567890123456789012",
          spanId: "1234567890123456",
          traceFlags: 1,
        }),
      },
    },
  } as unknown as RequestEvent;
}

describe("hooks.server", () => {
  beforeEach(() => {
    captureExceptionImmediateMock.mockReset().mockResolvedValue(undefined);
    enrichCurrentSpanMock.mockReset();
    getContextMock.mockReset().mockReturnValue(undefined);
    getSessionMock.mockReset().mockResolvedValue(null);
    withContextMock.mockReset().mockImplementation((_data, fn) => fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("proxies /ingest/static requests to PostHog assets host without cookies or non-PostHog auth", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("ok", {
        status: 200,
        headers: {
          "content-encoding": "br",
          "content-length": "99",
          "content-type": "application/javascript",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const event = createEvent("https://lightcms.example/ingest/static/array.js?v=1", {
      cookie: "session=secret",
      authorization: "Bearer private-token",
    });

    const response = await handle({
      event,
      resolve: vi.fn(),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("content-length")).toBeNull();
    expect(response.headers.get("content-type")).toBe("application/javascript");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe("https://us-assets.i.posthog.com/static/array.js?v=1");
    const forwardedHeaders = new Headers(init?.headers);
    expect(forwardedHeaders.get("cookie")).toBeNull();
    expect(forwardedHeaders.get("authorization")).toBeNull();
    expect(forwardedHeaders.get("x-forwarded-for")).toBe("203.0.113.10");
  });

  it("forwards PostHog Bearer phc_ tokens on /ingest/i/v1/traces", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const event = createEvent("https://lightcms.example/ingest/i/v1/traces", {
      authorization: "Bearer phc_valid_token",
    });

    await handle({
      event,
      resolve: vi.fn(),
    });

    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe("https://us.i.posthog.com/i/v1/traces");
    const forwardedHeaders = new Headers(init?.headers);
    expect(forwardedHeaders.get("authorization")).toBe("Bearer phc_valid_token");
  });

  it("populates PostHog distinctId from authenticated user when header is absent", async () => {
    getSessionMock.mockResolvedValue({
      session: { id: "sess-1", userId: "user-42" },
      user: { id: "user-42", email: "user@example.com" },
    });

    const event = createEvent("https://lightcms.example/cms", {
      cookie: "better-auth.session_token=sess-tok",
    });
    const resolve = vi.fn().mockResolvedValue(new Response("ok"));

    await handle({ event, resolve });

    expect(getSessionMock).toHaveBeenCalledTimes(1);
    expect(withContextMock).toHaveBeenCalledTimes(2);
    expect(withContextMock.mock.calls[1][0]).toEqual({
      distinctId: "user-42",
      sessionId: undefined,
    });
    expect(event.locals.posthogError?.distinctId).toBe("user-42");
  });

  it("populates PostHog sessionId and identified distinctId from cookie when tracing headers are absent", async () => {
    const now = Date.now();
    const cookiePayload = encodeURIComponent(
      JSON.stringify({
        distinct_id: "user-cookie-1",
        $user_state: "identified",
        $sesid: [now - 5000, "0194b1e0-0000-7000-8000-000000000001", now - 60000],
      }),
    );

    const event = createEvent("https://www.lightcms.me/github/install", {
      cookie: `ph_phc_test_key_posthog=${cookiePayload}`,
    });
    const resolve = vi.fn().mockResolvedValue(new Response("ok"));

    await handle({ event, resolve });

    expect(withContextMock).toHaveBeenCalledTimes(1);
    expect(withContextMock.mock.calls[0][0]).toEqual({
      distinctId: "user-cookie-1",
      sessionId: "0194b1e0-0000-7000-8000-000000000001",
    });
    expect(event.locals.posthogError?.distinctId).toBe("user-cookie-1");
    expect(event.locals.posthogError?.properties.$session_id).toBe(
      "0194b1e0-0000-7000-8000-000000000001",
    );
  });

  it("ignores expired PostHog session cookies and opted-out visitors", async () => {
    const now = Date.now();
    const expiredPayload = encodeURIComponent(
      JSON.stringify({
        distinct_id: "user-cookie-1",
        $user_state: "identified",
        $sesid: [
          now - 31 * 60 * 1000,
          "0194b1e0-0000-7000-8000-000000000002",
          now - 60 * 60 * 1000,
        ],
      }),
    );

    const expiredEvent = createEvent("https://www.lightcms.me/github/setup", {
      cookie: `ph_phc_test_key_posthog=${expiredPayload}`,
    });
    const resolve = vi.fn().mockResolvedValue(new Response("ok"));

    await handle({ event: expiredEvent, resolve });

    expect(withContextMock.mock.calls[0][0]).toEqual({
      distinctId: "user-cookie-1",
      sessionId: undefined,
    });

    const activePayload = encodeURIComponent(
      JSON.stringify({
        distinct_id: "user-cookie-1",
        $user_state: "identified",
        $sesid: [now - 1000, "0194b1e0-0000-7000-8000-000000000003", now - 2000],
      }),
    );
    const optedOutEvent = createEvent("https://www.lightcms.me/github/setup", {
      cookie: `ph_phc_test_key_posthog=${activePayload}; __ph_opt_in_out_phc_test_key=0`,
    });

    await handle({ event: optedOutEvent, resolve });

    expect(withContextMock.mock.calls[1][0]).toEqual({
      distinctId: undefined,
      sessionId: undefined,
    });
  });

  it("prefers authenticated locals.user.id over stale client distinctId while keeping sessionId", async () => {
    getSessionMock.mockResolvedValue({
      session: { id: "sess-1", userId: "user-new" },
      user: { id: "user-new", email: "new@example.com" },
    });

    const event = createEvent("https://www.lightcms.me/cms", {
      cookie: "better-auth.session_token=sess-tok",
      "x-posthog-distinct-id": "user-stale",
      "x-posthog-session-id": "0194b1e0-0000-7000-8000-000000000004",
    });
    const resolve = vi.fn().mockResolvedValue(new Response("ok"));

    await handle({ event, resolve });

    expect(withContextMock).toHaveBeenCalledTimes(2);
    expect(withContextMock.mock.calls[1][0]).toEqual({
      distinctId: "user-new",
      sessionId: "0194b1e0-0000-7000-8000-000000000004",
    });
    expect(event.locals.posthogError?.distinctId).toBe("user-new");
    expect(event.locals.posthogError?.properties.$session_id).toBe(
      "0194b1e0-0000-7000-8000-000000000004",
    );
  });

  it("skips getSession lookup when request has no session cookie or Authorization header", async () => {
    const event = createEvent("https://lightcms.example/api/docs");
    const resolve = vi.fn().mockResolvedValue(new Response("ok"));

    await handle({ event, resolve });

    expect(getSessionMock).not.toHaveBeenCalled();
    expect(event.locals.session).toBeUndefined();
    expect(event.locals.user).toBeUndefined();
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it("captures unknown server errors immediately via captureExceptionImmediate", async () => {
    const error = new Error("boom");
    const event = createEvent("https://lightcms.example/cms");
    event.locals.posthogError = {
      distinctId: "user-42",
      properties: { $session_id: "sess-1" },
    };

    const result = await handleError({
      kind: "unknown",
      error,
      event,
    });

    expect(result).toEqual({ message: "boom" });
    expect(captureExceptionImmediateMock).toHaveBeenCalledWith(error, {
      distinctId: "user-42",
      properties: { $session_id: "sess-1" },
    });
  });

  it("ignores expected app and framework errors in handleError", async () => {
    const event = createEvent("https://lightcms.example/missing");

    const appResult = await handleError({
      kind: "app",
      error: { status: 404, message: "Not Found" },
      event,
    });
    const frameworkResult = await handleError({
      kind: "framework",
      error: { status: 404, message: "Not Found" },
      event,
    });

    expect(appResult).toBeUndefined();
    expect(frameworkResult).toBeUndefined();
    expect(captureExceptionImmediateMock).not.toHaveBeenCalled();
  });

  it("allows origin-less form POST requests to OAuth2 token endpoints", async () => {
    const event = createEvent(
      "https://www.lightcms.me/api/auth/oauth2/token",
      {
        "content-type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      "POST",
    );
    const resolve = vi
      .fn()
      .mockResolvedValue(new Response('{"access_token":"tok"}', { status: 200 }));

    const response = await handle({ event, resolve });

    expect(response.status).toBe(200);
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it("allows bodyless DELETE requests to MCP endpoints without an Origin header", async () => {
    const event = createEvent("https://www.lightcms.me/mcp", {}, "DELETE");
    const resolve = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

    const response = await handle({ event, resolve });

    expect(response.status).toBe(204);
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it("blocks cross-site and origin-less form POSTs on non-exempt routes with 403", async () => {
    const crossSiteEvent = createEvent(
      "https://www.lightcms.me/auth/consent",
      {
        "content-type": "application/x-www-form-urlencoded",
        origin: "https://evil.example",
        accept: "application/json",
      },
      "POST",
    );
    const resolve = vi.fn();

    const jsonResponse = await handle({ event: crossSiteEvent, resolve });

    expect(jsonResponse.status).toBe(403);
    await expect(jsonResponse.json()).resolves.toEqual({
      message: "Cross-site POST form submissions are forbidden",
    });
    expect(resolve).not.toHaveBeenCalled();

    const missingOriginEvent = createEvent(
      "https://www.lightcms.me/api/image-upload",
      { "content-type": "multipart/form-data" },
      "POST",
    );

    const textResponse = await handle({ event: missingOriginEvent, resolve });

    expect(textResponse.status).toBe(403);
    await expect(textResponse.text()).resolves.toBe(
      "Cross-site POST form submissions are forbidden",
    );
    expect(resolve).not.toHaveBeenCalled();
  });

  it("replaces %app.lang% and %app.dir% in SSR HTML chunks", async () => {
    const arEvent = createEvent("https://www.lightcms.me/ar/docs");
    const resolve = vi.fn().mockImplementation(async (_ev, opts) => {
      const html = opts.transformPageChunk({
        html: '<html lang="%app.lang%" dir="%app.dir%">',
      });
      return new Response(html);
    });

    const response = await handle({ event: arEvent, resolve });

    await expect(response.text()).resolves.toBe('<html lang="ar" dir="rtl">');
  });

  it("allows same-origin form POSTs and cross-origin JSON POSTs on non-exempt routes", async () => {
    const sameOriginEvent = createEvent(
      "https://www.lightcms.me/auth/consent",
      {
        "content-type": "application/x-www-form-urlencoded",
        origin: "https://www.lightcms.me",
      },
      "POST",
    );
    const resolve = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));

    const sameOriginRes = await handle({ event: sameOriginEvent, resolve });
    expect(sameOriginRes.status).toBe(200);

    const jsonEvent = createEvent(
      "https://www.lightcms.me/api/rpc/docs",
      {
        "content-type": "application/json",
        origin: "https://other.example",
      },
      "POST",
    );

    const jsonRes = await handle({ event: jsonEvent, resolve });
    expect(jsonRes.status).toBe(200);
    expect(resolve).toHaveBeenCalledTimes(2);
  });
});
