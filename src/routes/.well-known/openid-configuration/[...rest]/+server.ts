import { handleMetadataOptions, handleOpenIdConfigMetadata } from "#lib/server/mcp/metadata";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ request }) => handleOpenIdConfigMetadata(request);
export const OPTIONS: RequestHandler = () => handleMetadataOptions();
