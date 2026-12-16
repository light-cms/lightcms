import { setDefaultResultOrder } from "node:dns";
import { context, isSpanContextValid, trace } from "@opentelemetry/api";
import type { RequestEvent } from "@sveltejs/kit";
import type { Handle, HandleServerError } from "@sveltejs/kit/hooks";
import { enrichCurrentSpan } from "posthog-node/otel";
import { isPostHogProxyPath, resolvePostHogProxyTarget } from "#lib/posthog-config";
import { ensureServerObservability } from "#lib/server/ai-observability";
import { getAuth } from "#lib/server/auth";
import { getServerPostHogConfig, posthog } from "#lib/server/posthog";
import { building, dev } from "$app/env";

if (typeof setDefaultResultOrder === "function") {
  setDefaultResultOrder("ipv4first");
}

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

function enrichActiveSpans(event: RequestEvent): void {
  if (event.tracing.enabled) {
    context.with(trace.setSpan(context.active(), event.tracing.root), () =>
      enrichCurrentSpan(posthog),
    );
  }
  enrichCurrentSpan(posthog);
}

export const handle: Handle = async ({ event, resolve }) => {
  if (isPostHogProxyPath(event.url.pathname)) {
    return await proxyPostHogRequest(event);
  }

  const existing = posthog.getContext();
  const headerDistinctId =
    existing?.distinctId ?? tracingId(event.request.headers.get("x-posthog-distinct-id"));
  const sessionId =
    existing?.sessionId ?? tracingId(event.request.headers.get("x-posthog-session-id"));

  const spanContext = event.tracing.root.spanContext();
  event.locals.posthogError = {
    distinctId: headerDistinctId,
    properties: {
      ...(sessionId ? { $session_id: sessionId } : {}),
      ...(event.tracing.enabled && isSpanContextValid(spanContext)
        ? { $trace_id: spanContext.traceId, $span_id: spanContext.spanId }
        : {}),
    },
  };

  return posthog.withContext(
    { distinctId: headerDistinctId, sessionId },
    async () => {
      if (!building) {
        const session = await getAuth().api.getSession({
          headers: event.request.headers,
        });

        event.locals.session = session?.session;
        event.locals.user = session?.user;
      }

      const resolvedDistinctId = headerDistinctId ?? event.locals.user?.id;
      if (resolvedDistinctId && resolvedDistinctId !== headerDistinctId) {
        if (event.locals.posthogError) {
          event.locals.posthogError.distinctId = resolvedDistinctId;
        }
        return posthog.withContext(
          { distinctId: resolvedDistinctId, sessionId },
          async () => {
            enrichActiveSpans(event);
            return await resolve(event);
          },
          { fresh: false },
        );
      }

      enrichActiveSpans(event);
      return await resolve(event);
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
