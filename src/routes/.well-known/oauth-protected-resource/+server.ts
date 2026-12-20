import { handleMetadataOptions, handleProtectedResourceMetadata } from "#lib/server/mcp/metadata";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ request }) => handleProtectedResourceMetadata(request);
export const OPTIONS: RequestHandler = () => handleMetadataOptions();
