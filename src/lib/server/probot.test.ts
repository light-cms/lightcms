import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { getProbot, resetProbotInstance } from "./probot";

const { privateKey: TEST_PRIVATE_KEY } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const ENV_KEYS = [
  "GITHUB_APP_ID",
  "GITHUB_PRIVATE_KEY",
  "GITHUB_WEBHOOK_SECRET",
  "APP_ID",
  "PRIVATE_KEY",
  "WEBHOOK_SECRET",
  "LOG_LEVEL",
] as const;

describe("getProbot", () => {
  beforeEach(() => {
    resetProbotInstance();
    for (const key of ENV_KEYS) {
      vi.stubEnv(key, "");
    }
  });

  afterEach(() => {
    resetProbotInstance();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("throws when GITHUB_APP_ID / APP_ID is missing", async () => {
    vi.stubEnv("GITHUB_PRIVATE_KEY", TEST_PRIVATE_KEY);
    vi.stubEnv("GITHUB_WEBHOOK_SECRET", "test-secret");

    await expect(getProbot()).rejects.toThrow("GITHUB_APP_ID (or APP_ID) is required");
  });

  it("throws when GITHUB_PRIVATE_KEY / PRIVATE_KEY is missing", async () => {
    vi.stubEnv("GITHUB_APP_ID", "12345");
    vi.stubEnv("GITHUB_WEBHOOK_SECRET", "test-secret");

    await expect(getProbot()).rejects.toThrow("GITHUB_PRIVATE_KEY (or PRIVATE_KEY) is required");
  });

  it("throws when GITHUB_WEBHOOK_SECRET / WEBHOOK_SECRET is missing instead of using 'development'", async () => {
    vi.stubEnv("GITHUB_APP_ID", "12345");
    vi.stubEnv("GITHUB_PRIVATE_KEY", TEST_PRIVATE_KEY);

    await expect(getProbot()).rejects.toThrow(
      "GITHUB_WEBHOOK_SECRET (or WEBHOOK_SECRET) is required",
    );
  });

  it("deduplicates concurrent initializations and supports Probot fallback env vars", async () => {
    vi.stubEnv("APP_ID", "98765");
    vi.stubEnv("PRIVATE_KEY", TEST_PRIVATE_KEY);
    vi.stubEnv("WEBHOOK_SECRET", "fallback-secret");

    const [first, second] = await Promise.all([getProbot(), getProbot()]);
    expect(first).toBe(second);
  });
});
