export const DEFAULT_POSTHOG_PROJECT_TOKEN = "phc_AS2JXQsqEwNNreH5kra5Eefd5TijExE5eiLfwdzXLhPg";
export const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com";
export const POSTHOG_INGEST_PATH = "/ingest";

export interface ResolvedPostHogConfig {
  apiKey: string;
  host: string;
  uiHost: string;
}

function readTrimmedEnv(
  env: Record<string, string | undefined> | undefined,
  key: string,
): string | undefined {
  const raw = env?.[key];
  if (typeof raw !== "string") {
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  return trimmed;
}

function normalizeHttpOrigin(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return undefined;
    }
    return parsed.origin;
  } catch {
    return undefined;
  }
}

function deriveUiHost(apiHost: string): string {
  try {
    const parsed = new URL(apiHost);
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === "us.i.posthog.com" || hostname === "us.posthog.com") {
      return "https://us.posthog.com";
    }
    if (hostname === "eu.i.posthog.com" || hostname === "eu.posthog.com") {
      return "https://eu.posthog.com";
    }
    return parsed.origin;
  } catch {
    return "https://us.posthog.com";
  }
}

export function resolvePostHogConfig(
  env?: Record<string, string | undefined>,
): ResolvedPostHogConfig {
  const apiKey =
    readTrimmedEnv(env, "PUBLIC_POSTHOG_PROJECT_TOKEN") ?? DEFAULT_POSTHOG_PROJECT_TOKEN;
  const host =
    normalizeHttpOrigin(readTrimmedEnv(env, "PUBLIC_POSTHOG_HOST")) ?? DEFAULT_POSTHOG_HOST;

  return {
    apiKey,
    host,
    uiHost: deriveUiHost(host),
  };
}

export function isPostHogProxyPath(pathname: string): boolean {
  return pathname === POSTHOG_INGEST_PATH || pathname.startsWith(`${POSTHOG_INGEST_PATH}/`);
}

export function resolvePostHogProxyTarget(configuredHost: string, pathname: string): URL | null {
  if (!isPostHogProxyPath(pathname)) {
    return null;
  }

  const upstreamPath = pathname.slice(POSTHOG_INGEST_PATH.length) || "/";
  const useAssetHost = upstreamPath.startsWith("/static/") || upstreamPath.startsWith("/array/");

  const origin = normalizeHttpOrigin(configuredHost) ?? DEFAULT_POSTHOG_HOST;
  const target = new URL(upstreamPath, origin);

  if (useAssetHost) {
    const hostname = target.hostname.toLowerCase();
    if (hostname === "us.i.posthog.com") {
      target.hostname = "us-assets.i.posthog.com";
    } else if (hostname === "eu.i.posthog.com") {
      target.hostname = "eu-assets.i.posthog.com";
    }
  }

  return target;
}
