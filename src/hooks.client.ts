import type { HandleClientError } from "@sveltejs/kit/hooks";
import posthog from "posthog-js";
import { captureLog } from "#lib/client/logging";
import { initBrowserTracing, startSpan } from "#lib/client/tracing";
import { POSTHOG_INGEST_PATH, resolvePostHogConfig } from "#lib/posthog-config";
import { dev } from "$app/env";
import { PUBLIC_POSTHOG_HOST, PUBLIC_POSTHOG_PROJECT_TOKEN } from "$app/env/public";

let posthogInitialized = false;

export function isPostHogInitialized() {
  return posthogInitialized;
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return String(error);
}

export function init() {
  const { apiKey, uiHost } = resolvePostHogConfig({
    PUBLIC_POSTHOG_PROJECT_TOKEN,
    PUBLIC_POSTHOG_HOST,
  });

  posthog.init(apiKey, {
    api_host: POSTHOG_INGEST_PATH,
    ui_host: uiHost,
    defaults: "2026-08-30",
    capture_pageview: "history_change",
    capture_pageleave: "if_capture_pageview",
    person_profiles: "identified_only",
    autocapture: {
      url_allowlist: [/\/(cms|auth|github)(\/|\?|$)/],
    },
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    disable_conversations: true,
    disable_surveys: true,
    disable_session_recording: true,
    tracing_headers: [window.location.hostname],
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    },
    logs: {
      serviceName: "lightcms-web",
      environment: dev ? "development" : "production",
    },
  });
  posthogInitialized = true;

  initBrowserTracing({
    posthogKey: apiKey,
    posthogHost: POSTHOG_INGEST_PATH,
  });
}

export const handleError: HandleClientError = ({ kind, error }) => {
  console.error(error);

  if (kind !== "unknown") {
    return;
  }

  if (!posthogInitialized) {
    return;
  }

  posthog.captureException(error);

  const span = startSpan("client.error");

  captureLog("error", describeError(error), {
    span,
    attributes: { "error.source": "sveltekit.handleError" },
  });

  span?.end();
};
