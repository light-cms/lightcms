import { handleAuthServerMetadata, handleMetadataOptions } from "#lib/server/mcp/metadata";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ request }) => handleAuthServerMetadata(request);
export const OPTIONS: RequestHandler = () => handleMetadataOptions();
