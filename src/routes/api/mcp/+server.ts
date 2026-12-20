import { createLightCmsMcpHandler } from "#lib/server/mcp/server";
import type { RequestHandler } from "./$types";

const handler = createLightCmsMcpHandler();

export const POST: RequestHandler = ({ request }) => handler(request);
export const GET = POST;
export const DELETE = POST;
