import { describe, expect, it } from "vite-plus/test";
import {
  DEFAULT_POSTHOG_HOST,
  DEFAULT_POSTHOG_PROJECT_TOKEN,
  isPostHogProxyPath,
  POSTHOG_INGEST_PATH,
  resolvePostHogConfig,
  resolvePostHogProxyTarget,
} from "./posthog-config";

describe("posthog-config", () => {
  it("falls back to default token and host when env vars are missing or blank", () => {
    expect(resolvePostHogConfig({})).toEqual({
      apiKey: DEFAULT_POSTHOG_PROJECT_TOKEN,
      host: DEFAULT_POSTHOG_HOST,
      uiHost: "https://us.posthog.com",
    });

    expect(
      resolvePostHogConfig({
        PUBLIC_POSTHOG_PROJECT_TOKEN: "   ",
        PUBLIC_POSTHOG_HOST: "not-a-url",
      }),
    ).toEqual({
      apiKey: DEFAULT_POSTHOG_PROJECT_TOKEN,
      host: DEFAULT_POSTHOG_HOST,
      uiHost: "https://us.posthog.com",
    });
  });

  it("uses configured PUBLIC_POSTHOG_PROJECT_TOKEN and PUBLIC_POSTHOG_HOST", () => {
    expect(
      resolvePostHogConfig({
        PUBLIC_POSTHOG_PROJECT_TOKEN: " phc_custom_token ",
        PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com/some/path",
      }),
    ).toEqual({
      apiKey: "phc_custom_token",
      host: "https://eu.i.posthog.com",
      uiHost: "https://eu.posthog.com",
    });
  });

  it("derives uiHost for self-hosted PostHog instances", () => {
    expect(
      resolvePostHogConfig({
        PUBLIC_POSTHOG_PROJECT_TOKEN: "phc_self_hosted",
        PUBLIC_POSTHOG_HOST: "https://analytics.example.com:8443",
      }),
    ).toEqual({
      apiKey: "phc_self_hosted",
      host: "https://analytics.example.com:8443",
      uiHost: "https://analytics.example.com:8443",
    });
  });

  it("detects PostHog ingest paths accurately without matching unrelated prefixes", () => {
    expect(isPostHogProxyPath(POSTHOG_INGEST_PATH)).toBe(true);
    expect(isPostHogProxyPath("/ingest/e/")).toBe(true);
    expect(isPostHogProxyPath("/ingest/static/array.js")).toBe(true);
    expect(isPostHogProxyPath("/ingesting")).toBe(false);
    expect(isPostHogProxyPath("/docs")).toBe(false);
  });

  it("routes /ingest/static and /ingest/array to the regional assets host", () => {
    expect(
      resolvePostHogProxyTarget("https://us.i.posthog.com", "/ingest/static/array.js")?.toString(),
    ).toBe("https://us-assets.i.posthog.com/static/array.js");

    expect(
      resolvePostHogProxyTarget(
        "https://eu.i.posthog.com",
        "/ingest/array/phc_123/config.js",
      )?.toString(),
    ).toBe("https://eu-assets.i.posthog.com/array/phc_123/config.js");

    expect(
      resolvePostHogProxyTarget("https://us.i.posthog.com", "/ingest/i/v1/traces")?.toString(),
    ).toBe("https://us.i.posthog.com/i/v1/traces");

    expect(
      resolvePostHogProxyTarget(
        "https://analytics.example.com",
        "/ingest/static/array.js",
      )?.toString(),
    ).toBe("https://analytics.example.com/static/array.js");

    expect(resolvePostHogProxyTarget("https://us.i.posthog.com", "/other")).toBeNull();
  });
});
