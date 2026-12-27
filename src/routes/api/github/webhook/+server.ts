import type { EmitterWebhookEventName } from "@octokit/webhooks";
import { getProbot } from "#lib/server/probot";
import type { RequestHandler } from "./$types";

function missingHeadersResponse(): Response {
  return Response.json({ error: "Missing required GitHub webhook headers" }, { status: 400 });
}

function invalidPayloadResponse(): Response {
  return Response.json({ error: "Invalid webhook JSON payload" }, { status: 400 });
}

function signatureErrorResponse(): Response {
  return Response.json({ error: "Invalid webhook signature" }, { status: 401 });
}

function processingErrorResponse(): Response {
  return Response.json({ error: "Failed to process webhook" }, { status: 500 });
}

function collectErrorMessages(error: unknown): string[] {
  if (error instanceof AggregateError) {
    return [error.message, ...error.errors.flatMap(collectErrorMessages)];
  }
  if (error instanceof Error) {
    return [error.message];
  }
  return [String(error)];
}

function isSignatureVerificationError(error: unknown): boolean {
  return collectErrorMessages(error).some((message) =>
    message.includes("signature does not match event payload and secret"),
  );
}

function isInvalidJsonPayloadError(error: unknown): boolean {
  return collectErrorMessages(error).some((message) => message === "Invalid JSON");
}

export const POST: RequestHandler = async ({ request }): Promise<Response> => {
  const eventName = request.headers.get("x-github-event");
  const signature = request.headers.get("x-hub-signature-256");
  const deliveryId = request.headers.get("x-github-delivery");

  if (eventName === null || signature === null || deliveryId === null) {
    return missingHeadersResponse();
  }

  const rawBody = await request.text();

  try {
    const probot = await getProbot();
    await probot.webhooks.verifyAndReceive({
      id: deliveryId,
      name: eventName as EmitterWebhookEventName,
      payload: rawBody,
      signature,
    });
  } catch (error) {
    if (isSignatureVerificationError(error)) {
      console.error("GitHub webhook signature verification failed", {
        deliveryId,
      });
      return signatureErrorResponse();
    }
    if (isInvalidJsonPayloadError(error)) {
      console.error("GitHub webhook payload was not valid JSON", {
        deliveryId,
      });
      return invalidPayloadResponse();
    }
    const message = error instanceof Error ? error.message : String(error);
    console.error("GitHub webhook processing failed", { deliveryId, message });
    return processingErrorResponse();
  }

  return new Response("OK", { status: 200 });
};
