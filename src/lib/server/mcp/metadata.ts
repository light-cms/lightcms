import {
  oauthProviderAuthServerMetadata,
  oauthProviderOpenIdConfigMetadata,
} from "@better-auth/oauth-provider";
import { generateProtectedResourceMetadata, metadataCorsOptionsRequestHandler } from "mcp-handler";
import { getAuth, resolveMcpResources } from "#lib/server/auth";

const METADATA_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "max-age=3600",
  "Content-Type": "application/json",
};

export async function handleProtectedResourceMetadata(request: Request): Promise<Response> {
  const auth = getAuth();
  const { baseURL } = await auth.$context;
  const issuer = new URL(baseURL).origin;
  const resources = resolveMcpResources();
  const pathname = new URL(request.url).pathname.replace(/\/+$/, "");
  const resourceUrl =
    pathname.endsWith("/mcp") && !pathname.endsWith("/api/mcp")
      ? resources.rootMcp
      : resources.apiMcp;

  const metadata = generateProtectedResourceMetadata({
    authServerUrls: [issuer],
    resourceUrl,
    additionalMetadata: {
      scopes_supported: ["mcp:tools"],
      bearer_methods_supported: ["header"],
    },
  });

  return new Response(JSON.stringify(metadata), {
    status: 200,
    headers: METADATA_CORS_HEADERS,
  });
}

export async function handleAuthServerMetadata(request: Request): Promise<Response> {
  return oauthProviderAuthServerMetadata(getAuth(), {
    headers: { "Access-Control-Allow-Origin": "*" },
  })(request);
}

export async function handleOpenIdConfigMetadata(request: Request): Promise<Response> {
  return oauthProviderOpenIdConfigMetadata(getAuth(), {
    headers: { "Access-Control-Allow-Origin": "*" },
  })(request);
}

export function handleMetadataOptions(): Response {
  return metadataCorsOptionsRequestHandler()();
}
