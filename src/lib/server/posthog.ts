import { PostHog } from "posthog-node";
import { resolvePostHogConfig } from "#lib/posthog-config";

const FLUSH_TIMEOUT_MS = 2000;
const SHUTDOWN_HOOK_SYMBOL = Symbol.for("lightcms.posthog.shutdownHookRegistered");

const config = resolvePostHogConfig(process.env);
const serverFetch = globalThis.fetch;

export const posthog = new PostHog(config.apiKey, {
  host: config.host,
  fetch: (url, options) => serverFetch(url, options),
});

export function getServerPostHogConfig() {
  return config;
}

async function withTimeout(promise: Promise<unknown>, timeoutMs: number): Promise<void> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      promise.catch(() => {}),
      new Promise<void>((resolve) => {
        timeout = setTimeout(resolve, timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

export async function flushPostHog(timeoutMs = FLUSH_TIMEOUT_MS): Promise<void> {
  await withTimeout(posthog.flush(), timeoutMs);
}

export async function shutdownPostHog(): Promise<void> {
  await withTimeout(posthog.shutdown(), FLUSH_TIMEOUT_MS);
}

const globalState = globalThis as Record<symbol, boolean | undefined>;
if (typeof process !== "undefined" && !globalState[SHUTDOWN_HOOK_SYMBOL]) {
  globalState[SHUTDOWN_HOOK_SYMBOL] = true;
  const handleProcessExit = () => {
    void shutdownPostHog();
  };
  process.once("SIGTERM", handleProcessExit);
  process.once("SIGINT", handleProcessExit);
}

export async function captureServerEvent(
  distinctId: string,
  event: string,
  properties?: Record<string, unknown>,
): Promise<void> {
  try {
    await withTimeout(
      posthog.captureImmediate({
        distinctId,
        event,
        properties,
      }),
      FLUSH_TIMEOUT_MS,
    );
  } catch (error) {
    console.error("Failed to capture PostHog server event:", error);
  }
}

export function recordWitAiRequestMetrics(
  status: "network_error" | "http_error" | "success",
  durationMs: number,
  distinctId?: string,
): void {
  try {
    posthog.capture({
      ...(distinctId ? { distinctId } : {}),
      event: "wit_ai_request",
      properties: {
        status,
        duration_ms: durationMs,
      },
    });
  } catch (error) {
    console.error("Failed to record Wit.ai request metrics:", error);
  }
}
