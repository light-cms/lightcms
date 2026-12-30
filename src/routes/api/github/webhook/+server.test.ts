import { createHmac, generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { resetProbotInstance } from "#lib/server/probot";
import { POST } from "./+server";
import type { RequestEvent } from "./$types";

const { privateKey: TEST_PRIVATE_KEY } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const TEST_SECRET = "webhook-test-secret-32-chars-min";

function signPayload(payload: string, secret = TEST_SECRET): string {
  const digest = createHmac("sha256", secret).update(payload).digest("hex");
  return `sha256=${digest}`;
}

function createWebhookEvent(
  body: string,
  headers: Record<string, string | null> = {},
): RequestEvent {
  const requestHeaders = new Headers();
  const defaults: Record<string, string> = {
    "x-github-event": "ping",
    "x-github-delivery": "delivery-123",
    "x-hub-signature-256": signPayload(body),
    "content-type": "application/json",
  };

  for (const [key, value] of Object.entries(defaults)) {
    if (headers[key] !== null) {
      requestHeaders.set(key, headers[key] ?? value);
    }
  }

  return {
    request: new Request("https://www.lightcms.me/api/github/webhook", {
      method: "POST",
      headers: requestHeaders,
      body,
    }),
  } as unknown as RequestEvent;
}

describe("POST /api/github/webhook", () => {
  beforeEach(() => {
    resetProbotInstance();
    vi.stubEnv("GITHUB_APP_ID", "12345");
    vi.stubEnv("GITHUB_PRIVATE_KEY", TEST_PRIVATE_KEY);
    vi.stubEnv("GITHUB_WEBHOOK_SECRET", TEST_SECRET);
  });

  afterEach(() => {
    resetProbotInstance();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns 400 when required GitHub webhook headers are missing", async () => {
    const response = await POST(
      createWebhookEvent("{}", {
        "x-hub-signature-256": null,
      }),
    );

    expect(response.status).toBe(400);
  });

  it("verifies valid webhook signatures and dispatches ping events", async () => {
    const payload = JSON.stringify({
      zen: "Keep it logically awesome.",
      hook: { id: 1 },
    });
    const response = await POST(createWebhookEvent(payload));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("OK");
  });

  it("returns 401 when the webhook signature is invalid", async () => {
    const payload = JSON.stringify({ zen: "Keep it logically awesome." });
    const response = await POST(
      createWebhookEvent(payload, {
        "x-hub-signature-256": signPayload(payload, "wrong-secret"),
      }),
    );

    expect(response.status).toBe(401);
  });

  it("returns 400 when a signed payload contains invalid JSON", async () => {
    const invalidJson = "{not-valid-json";
    const response = await POST(createWebhookEvent(invalidJson));

    expect(response.status).toBe(400);
  });

  it("returns 500 rather than 401 when a handler error message mentions signature", async () => {
    const payload = JSON.stringify({ zen: "test" });
    const probotModule = await import("#lib/server/probot");
    vi.spyOn(probotModule, "getProbot").mockResolvedValueOnce({
      webhooks: {
        verifyAndReceive: vi.fn().mockRejectedValueOnce(new Error("Missing signature field in DB")),
      },
    } as never);

    const response = await POST(createWebhookEvent(payload));
    expect(response.status).toBe(500);
  });
});
