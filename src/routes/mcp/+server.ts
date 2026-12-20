import { resolveMcpResources } from "#lib/server/auth";
import { createLightCmsMcpHandler } from "#lib/server/mcp/server";
import type { RequestHandler } from "./$types";

let cachedHandler: ((request: Request) => Promise<Response>) | null = null;

function getHandler() {
  if (!cachedHandler) {
    cachedHandler = createLightCmsMcpHandler({
      resource: resolveMcpResources().rootMcp,
    });
  }
  return cachedHandler;
}

export const POST: RequestHandler = ({ request }) => getHandler()(request);
export const GET = POST;
export const DELETE = POST;
