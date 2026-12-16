import { OpenTelemetry } from "@ai-sdk/otel";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { PostHogSpanProcessor } from "@posthog/ai/otel";
import { registerTelemetry } from "ai";
import { PostHogContextSpanProcessor } from "posthog-node/otel";
import { resolvePostHogConfig } from "#lib/posthog-config";
import { posthog } from "#lib/server/posthog";

const SERVICE_NAME = "lightcms";
const FLUSH_TIMEOUT_MS = 2000;
const OBSERVABILITY_SYMBOL = Symbol.for("lightcms.posthog.serverObservability");

interface ObservabilityState {
  contextSpanProcessor: PostHogContextSpanProcessor;
  aiSpanProcessor: PostHogSpanProcessor;
  logProvider: LoggerProvider;
  logger: ReturnType<LoggerProvider["getLogger"]>;
  sdk: NodeSDK;
}

const globalState = globalThis as Record<symbol, ObservabilityState | undefined>;

function isTestRuntime(): boolean {
  return process.env.VITEST === "true" || process.env.NODE_ENV === "test";
}

export function ensureServerObservability(): ObservabilityState | undefined {
  if (isTestRuntime()) {
    return undefined;
  }

  const existing = globalState[OBSERVABILITY_SYMBOL];
  if (existing) {
    return existing;
  }

  const { apiKey, host } = resolvePostHogConfig(process.env);
  const contextSpanProcessor = new PostHogContextSpanProcessor(posthog);
  const aiSpanProcessor = new PostHogSpanProcessor({
    projectToken: apiKey,
    host,
    privacyMode: false,
  });
  const logProcessor = new BatchLogRecordProcessor({
    exporter: new OTLPLogExporter({
      url: new URL("/i/v1/logs", host).toString(),
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    }),
  });

  const resource = resourceFromAttributes({
    "service.name": SERVICE_NAME,
  });
  const sdk = new NodeSDK({
    resource,
    spanProcessors: [contextSpanProcessor, aiSpanProcessor],
  });

  // Keep this provider dedicated to the purpose-written PostHog logs below.
  // Do not attach the exporter to the global provider or existing application loggers.
  const logProvider = new LoggerProvider({
    resource,
    processors: [logProcessor],
  });
  const logger = logProvider.getLogger("lightcms.posthog");

  sdk.start();

  registerTelemetry(
    new OpenTelemetry({
      enrichSpan: ({ runtimeContext }) => ({
        "posthog.distinct_id":
          typeof runtimeContext?.distinctId === "string" ? runtimeContext.distinctId : undefined,
        $ai_session_id:
          typeof runtimeContext?.sessionId === "string" ? runtimeContext.sessionId : undefined,
        $ai_trace_name:
          typeof runtimeContext?.traceName === "string" ? runtimeContext.traceName : undefined,
      }),
    }),
  );

  const state: ObservabilityState = {
    contextSpanProcessor,
    aiSpanProcessor,
    logProvider,
    logger,
    sdk,
  };
  globalState[OBSERVABILITY_SYMBOL] = state;
  return state;
}

export function emitPostHogLog(
  body: string,
  attributes: Record<string, string | number | boolean>,
) {
  const state = ensureServerObservability();
  state?.logger.emit({
    severityText: "INFO",
    body,
    attributes,
  });
}

export async function flushAiObservability() {
  const state = globalState[OBSERVABILITY_SYMBOL];
  if (!state) {
    return;
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    await Promise.race([
      Promise.all([
        state.contextSpanProcessor.forceFlush(),
        state.aiSpanProcessor.forceFlush(),
        state.logProvider.forceFlush(),
      ]).catch(() => {}),
      new Promise<void>((resolve) => {
        timeout = setTimeout(resolve, FLUSH_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}
