import {
  getPublicOrigin,
  metadataCorsOptionsRequestHandler,
  protectedResourceHandler,
} from "mcp-handler";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ request }) => {
  const origin = getPublicOrigin(request);
  const handler = protectedResourceHandler({
    authServerUrls: [origin],
    resourceUrl: `${origin}/api/mcp`,
  });
  return handler(request);
};

export const OPTIONS: RequestHandler = () => {
  return metadataCorsOptionsRequestHandler()();
};
