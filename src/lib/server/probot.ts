import { Probot } from "probot";
import app from "#lib/bot/index";

type ProbotLogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal" | "silent";

const VALID_LOG_LEVELS = new Set<ProbotLogLevel>([
  "trace",
  "debug",
  "info",
  "warn",
  "error",
  "fatal",
  "silent",
]);

let probotPromise: Promise<Probot> | null = null;

function firstNonEmptyEnv(...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = process.env[key]?.trim();
    if (value && value.length > 0) {
      return value;
    }
  }
  return undefined;
}

function resolveLogLevel(): ProbotLogLevel {
  const configured = process.env.LOG_LEVEL?.trim().toLowerCase() as ProbotLogLevel | undefined;
  if (configured && VALID_LOG_LEVELS.has(configured)) {
    return configured;
  }
  if (process.env.VITEST === "true" || process.env.NODE_ENV === "test") {
    return "silent";
  }
  return "info";
}

function resolveProbotConfig() {
  const appId = firstNonEmptyEnv("GITHUB_APP_ID", "APP_ID");
  if (!appId) {
    throw new Error("GITHUB_APP_ID (or APP_ID) is required to initialize Probot.");
  }

  const privateKey = firstNonEmptyEnv("GITHUB_PRIVATE_KEY", "PRIVATE_KEY");
  if (!privateKey) {
    throw new Error("GITHUB_PRIVATE_KEY (or PRIVATE_KEY) is required to initialize Probot.");
  }

  const secret = firstNonEmptyEnv("GITHUB_WEBHOOK_SECRET", "WEBHOOK_SECRET");
  if (!secret) {
    throw new Error("GITHUB_WEBHOOK_SECRET (or WEBHOOK_SECRET) is required to initialize Probot.");
  }

  return {
    appId,
    privateKey,
    secret,
    logLevel: resolveLogLevel(),
  };
}

/**
 * Returns the shared Probot instance, deduplicating concurrent cold-start initializations.
 */
export async function getProbot(): Promise<Probot> {
  if (probotPromise) {
    return probotPromise;
  }

  const config = resolveProbotConfig();
  probotPromise = (async () => {
    const probot = new Probot(config);
    await probot.ready();
    await probot.load(app);
    return probot;
  })().catch((error: unknown) => {
    probotPromise = null;
    throw error;
  });

  return probotPromise;
}

/**
 * Clears the cached Probot instance for unit tests.
 */
export function resetProbotInstance(): void {
  probotPromise = null;
}
