import { context, isSpanContextValid, trace } from "@opentelemetry/api";
import type { RequestEvent } from "@sveltejs/kit";
import type { Handle, HandleServerError } from "@sveltejs/kit/hooks";
import { cookieStoreFromHeader, readPostHogCookie } from "posthog-node";
import { enrichCurrentSpan } from "posthog-node/otel";
import { getTextDirection, resolveLocaleFromPathname } from "#lib/i18n";
import { isPostHogProxyPath, resolvePostHogProxyTarget } from "#lib/posthog-config";
import { ensureServerObservability } from "#lib/server/ai-observability";
import { getAuth } from "#lib/server/auth";
import { runWithLocale } from "#lib/server/i18n";
import { getServerPostHogConfig, posthog } from "#lib/server/posthog";
import { building, dev } from "$app/env";

// if (typeof setDefaultResultOrder === "function") {
//   setDefaultResultOrder("ipv4first");
// }

if (!building) {
  ensureServerObservability();
}

declare global {
  namespace App {
    interface Locals {
      posthogError?: {
        distinctId: string | undefined;
        properties: Record<string, string>;
      };
    }
  }
}

function tracingId(value: string | null | undefined): string | undefined {
  return (
    value
      ?.split("")
      .filter((character: string) => {
        const code = character.charCodeAt(0);
        return !(code <= 0x1f || (code >= 0x7f && code <= 0x9f));
      })
      .join("")
      .trim()
      .slice(0, 1000) || undefined
  );
}

function readClientIp(event: RequestEvent): string | undefined {
  const forwarded = event.request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded;
  }
  try {
    return event.getClientAddress();
  } catch {
    return undefined;
  }
}

const POSTHOG_PROXY_TIMEOUT_MS = 8000;
const STRIPPED_PROXY_HEADERS = [
  "cookie",
  "connection",
  "content-length",
  "transfer-encoding",
  "keep-alive",
  "accept-encoding",
] as const;

async function proxyPostHogRequest(event: RequestEvent): Promise<Response> {
  const { host } = getServerPostHogConfig();
  const target = resolvePostHogProxyTarget(host, event.url.pathname);
  if (!target) {
    return new Response("Not Found", { status: 404 });
  }
  target.search = event.url.search;

  const headers = new Headers(event.request.headers);
  headers.set("host", target.host);
  for (const headerName of STRIPPED_PROXY_HEADERS) {
    headers.delete(headerName);
  }

  const authorization = headers.get("authorization") ?? "";
  if (!/^Bearer ph[csx]_/.test(authorization)) {
    headers.delete("authorization");
  }

  const clientIp = readClientIp(event);
  if (clientIp) {
    headers.set("x-forwarded-for", clientIp);
  }

  try {
    const requestInit: RequestInit & { duplex?: "half" } = {
      method: event.request.method,
      headers,
      body: event.request.body,
      signal: AbortSignal.timeout(POSTHOG_PROXY_TIMEOUT_MS),
    };
    if (event.request.body !== null) {
      requestInit.duplex = "half";
    }
    const upstream = await fetch(target.toString(), requestInit);
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.delete("content-encoding");
    responseHeaders.delete("content-length");
    responseHeaders.delete("transfer-encoding");

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    if (dev) {
      return new Response(null, { status: 204 });
    }
    console.error("Failed to proxy PostHog request:", error);
    return new Response("Bad Gateway", { status: 502 });
  }
}

const MUTATING_FORM_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const FORM_CONTENT_TYPES = new Set([
  "application/x-www-form-urlencoded",
  "multipart/form-data",
  "text/plain",
  "application/x-sveltekit-formdata",
  "text/ping",
]);
const CSRF_EXEMPT_PATHS = new Set([
  "/api/auth/oauth2/token",
  "/api/auth/oauth2/revoke",
  "/api/auth/oauth2/introspect",
  "/api/auth/oauth2/register",
  "/api/auth/oauth2/userinfo",
  "/api/github/webhook",
  "/api/mcp",
  "/mcp",
]);

function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, "");
  if (trimmed.length === 0) {
    return "/";
  }
  return trimmed;
}

function canSkipCorsPreflight(request: Request): boolean {
  const contentType = request.headers.get("content-type");
  if (!contentType) {
    return true;
  }
  const mediaType = contentType.split(";", 1)[0].trim().toLowerCase();
  if (mediaType.length === 0) {
    return true;
  }
  return FORM_CONTENT_TYPES.has(mediaType);
}

function checkCsrf(event: RequestEvent): Response | null {
  if (dev || building) {
    return null;
  }

  const { request, url } = event;
  if (!MUTATING_FORM_METHODS.has(request.method)) {
    return null;
  }

  if (CSRF_EXEMPT_PATHS.has(normalizePathname(url.pathname))) {
    return null;
  }

  if (!canSkipCorsPreflight(request)) {
    return null;
  }

  if (request.headers.get("origin") === url.origin) {
    return null;
  }

  const message = `Cross-site ${request.method} form submissions are forbidden`;
  if (request.headers.get("accept") === "application/json") {
    return Response.json({ message }, { status: 403 });
  }

  return new Response(message, {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

function enrichActiveSpans(event: RequestEvent): void {
  if (event.tracing.enabled) {
    context.with(trace.setSpan(context.active(), event.tracing.root), () =>
      enrichCurrentSpan(posthog),
    );
  }
  enrichCurrentSpan(posthog);
}

function hasSessionCredentials(headers: Headers): boolean {
  const authorization = headers.get("authorization");
  if (authorization && authorization.trim().length > 0) {
    return true;
  }

  const cookie = headers.get("cookie");
  if (!cookie) {
    return false;
  }

  return cookie.includes("session_token=");
}

const POSTHOG_SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const POSTHOG_SESSION_MAX_LENGTH_MS = 24 * 60 * 60 * 1000;
const OPTED_OUT_CONSENT_VALUES = new Set(["0", "false", "no"]);

function isRecentSessionTimestamp(
  timestamp: number | undefined,
  now: number,
  maxAgeMs: number,
): boolean {
  if (typeof timestamp !== "number" || !Number.isFinite(timestamp)) {
    return false;
  }
  return Math.abs(now - timestamp) <= maxAgeMs;
}

/**
 * Extracts PostHog session and identified distinct ID from the `posthog-js`
 * cookie for full-page navigations and redirects where tracing headers are absent.
 */
function readPostHogCookieContext(cookieHeader: string | null): {
  distinctId: string | undefined;
  sessionId: string | undefined;
} {
  if (!cookieHeader) {
    return { distinctId: undefined, sessionId: undefined };
  }

  const { apiKey } = getServerPostHogConfig();
  if (!apiKey) {
    return { distinctId: undefined, sessionId: undefined };
  }

  const cookies = cookieStoreFromHeader(cookieHeader);
  const consentValue = cookies.get(`__ph_opt_in_out_${apiKey}`)?.value?.trim().toLowerCase();
  if (consentValue && OPTED_OUT_CONSENT_VALUES.has(consentValue)) {
    return { distinctId: undefined, sessionId: undefined };
  }

  const cookieState = readPostHogCookie(cookies, apiKey);
  if (!cookieState) {
    return { distinctId: undefined, sessionId: undefined };
  }

  const now = Date.now();
  const hasRecentActivity = isRecentSessionTimestamp(
    cookieState.sessionLastActivityTimestamp,
    now,
    POSTHOG_SESSION_IDLE_TIMEOUT_MS,
  );
  const startTimestamp =
    cookieState.sessionStartTimestamp ?? cookieState.sessionLastActivityTimestamp;
  const withinMaxDuration = isRecentSessionTimestamp(
    startTimestamp,
    now,
    POSTHOG_SESSION_MAX_LENGTH_MS,
  );

  let sessionId: string | undefined;
  if (hasRecentActivity && withinMaxDuration) {
    sessionId = tracingId(cookieState.sessionId);
  }

  let distinctId: string | undefined;
  if (cookieState.isIdentified) {
    distinctId = tracingId(cookieState.distinctId);
  }

  return { distinctId, sessionId };
}

function resolvePostHogRequestContext(event: RequestEvent): {
  distinctId: string | undefined;
  sessionId: string | undefined;
} {
  const existing = posthog.getContext();
  const headerDistinctId =
    existing?.distinctId ?? tracingId(event.request.headers.get("x-posthog-distinct-id"));
  const headerSessionId =
    existing?.sessionId ?? tracingId(event.request.headers.get("x-posthog-session-id"));

  if (headerDistinctId && headerSessionId) {
    return { distinctId: headerDistinctId, sessionId: headerSessionId };
  }

  const cookieContext = readPostHogCookieContext(event.request.headers.get("cookie"));
  return {
    distinctId: headerDistinctId ?? cookieContext.distinctId,
    sessionId: headerSessionId ?? cookieContext.sessionId,
  };
}

export const handle: Handle = async ({ event, resolve }) => {
  const csrfResponse = checkCsrf(event);
  if (csrfResponse) {
    return csrfResponse;
  }

  if (isPostHogProxyPath(event.url.pathname)) {
    return await proxyPostHogRequest(event);
  }

  const { distinctId: initialDistinctId, sessionId } = resolvePostHogRequestContext(event);

  const spanContext = event.tracing.root.spanContext();
  event.locals.posthogError = {
    distinctId: initialDistinctId,
    properties: {
      ...(sessionId ? { $session_id: sessionId } : {}),
      ...(event.tracing.enabled && isSpanContextValid(spanContext)
        ? { $trace_id: spanContext.traceId, $span_id: spanContext.spanId }
        : {}),
    },
  };

  const locale = resolveLocaleFromPathname(event.url.pathname);
  const dir = getTextDirection(locale);
  const resolveLocalized = () =>
    runWithLocale(locale, () =>
      resolve(event, {
        transformPageChunk: ({ html }) =>
          html.replace("%app.lang%", locale).replace("%app.dir%", dir),
      }),
    );

  return posthog.withContext(
    { distinctId: initialDistinctId, sessionId },
    async () => {
      if (!building && hasSessionCredentials(event.request.headers)) {
        const session = await getAuth().api.getSession({
          headers: event.request.headers,
        });

        event.locals.session = session?.session;
        event.locals.user = session?.user;
      }

      const resolvedDistinctId = event.locals.user?.id ?? initialDistinctId;
      if (resolvedDistinctId && resolvedDistinctId !== initialDistinctId) {
        if (event.locals.posthogError) {
          event.locals.posthogError.distinctId = resolvedDistinctId;
        }
        return posthog.withContext(
          { distinctId: resolvedDistinctId, sessionId },
          async () => {
            enrichActiveSpans(event);
            return await resolveLocalized();
          },
          { fresh: false },
        );
      }

      enrichActiveSpans(event);
      return await resolveLocalized();
    },
    { fresh: true },
  );
};

export const handleError: HandleServerError = async ({ kind, error, event }) => {
  if (kind !== "unknown") {
    return;
  }

  try {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        posthog.captureExceptionImmediate(error, {
          distinctId: event.locals.posthogError?.distinctId ?? event.locals.user?.id,
          properties: event.locals.posthogError?.properties,
        }),
        new Promise<void>((resolve) => {
          timeout = setTimeout(resolve, 2000);
        }),
      ]);
    } finally {
      if (timeout) {
        clearTimeout(timeout);
      }
    }
  } catch (captureError) {
    console.error("Failed to capture server exception in PostHog:", captureError);
  }

  return { message: error instanceof Error ? error.message : "Internal Error" };
};
