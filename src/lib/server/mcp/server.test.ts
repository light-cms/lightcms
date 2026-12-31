import { describe, expect, it, vi } from "vite-plus/test";
import type { DocEntry } from "#lib/server/docs";
import {
  GET as getAuthServerMeta,
  OPTIONS as optionsAuthServerMeta,
} from "../../../routes/.well-known/oauth-authorization-server/+server";
import {
  GET as getProtectedResource,
  OPTIONS as optionsProtectedResource,
} from "../../../routes/.well-known/oauth-protected-resource/+server";
import { GET as getProtectedResourceSubpath } from "../../../routes/.well-known/oauth-protected-resource/[...rest]/+server";
import { GET as getOpenIdMeta } from "../../../routes/.well-known/openid-configuration/+server";
import { createLightCmsMcpHandler } from "./server";

function mcpPost(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("https://lightcms.example.com/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

async function parseMcpResponse(response: Response): Promise<Record<string, unknown>> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const raw = await response.text();
    for (const block of raw.split(/\r?\n\r?\n/)) {
      const dataLines = block
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).replace(/^ /, ""));
      if (dataLines.length === 0) {
        continue;
      }
      const parsed = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
      if ("result" in parsed || "error" in parsed) {
        return parsed;
      }
    }
    throw new Error(`No JSON-RPC payload found in SSE response: ${raw}`);
  }
  return (await response.json()) as Record<string, unknown>;
}

const sampleDocs: DocEntry[] = [
  {
    slug: "self-hosting-lightcms",
    title: "Self-Hosting LightCMS",
    description: "Deploy your own LightCMS instance.",
    keywords: ["docker", "self-host"],
    serial: 1,
    date: "2026-01-01T00:00:00.000Z",
    preview: "/og-image.png",
    raw: "# Self Hosting LightCMS\n\nConfigure your environment variables.",
    section: "Get Started",
    badge: null,
  },
];

describe("LightCMS /api/mcp server handler", () => {
  it("rejects unauthenticated requests with 401 and RFC 9728 WWW-Authenticate metadata", async () => {
    const handler = createLightCmsMcpHandler({
      getSession: async () => null,
    });

    const response = await handler(
      mcpPost({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
      }),
    );

    expect(response.status).toBe(401);
    const challenge = response.headers.get("www-authenticate") ?? "";
    expect(challenge).toContain("Bearer");
    expect(challenge).toContain(
      "https://lightcms.example.com/.well-known/oauth-protected-resource",
    );
  });

  it("lists all 7 tools and executes docs search and read when authenticated", async () => {
    const handler = createLightCmsMcpHandler({
      getSession: async (headers) => {
        if (headers.get("authorization") === "Bearer valid-session-token") {
          return { user: { id: "user-123", email: "editor@example.com" } };
        }
        return null;
      },
      loadDocs: async () => sampleDocs,
    });

    const authHeaders = {
      authorization: "Bearer valid-session-token",
    };

    const listRes = await handler(
      mcpPost({ jsonrpc: "2.0", id: 1, method: "tools/list" }, authHeaders),
    );
    expect(listRes.status).toBe(200);
    const listRpc = await parseMcpResponse(listRes);
    const listedTools = (listRpc.result as { tools: Array<{ name: string }> }).tools;
    expect(listedTools.map((t) => t.name)).toEqual([
      "search_contents",
      "read_content",
      "open_content",
      "create_content",
      "edit_content",
      "delete_content",
      "new_folder",
    ]);

    const searchRes = await handler(
      mcpPost(
        {
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: {
            name: "search_contents",
            arguments: { query: "self-hosting", scope: "docs" },
          },
        },
        authHeaders,
      ),
    );
    expect(searchRes.status).toBe(200);
    const searchRpc = await parseMcpResponse(searchRes);
    const searchResult = searchRpc.result as {
      structuredContent: { total: number; results: Array<{ id: string }> };
    };
    expect(searchResult.structuredContent.total).toBe(1);
    expect(searchResult.structuredContent.results[0]?.id).toBe("self-hosting-lightcms");

    const readRes = await handler(
      mcpPost(
        {
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: {
            name: "read_content",
            arguments: { scope: "docs", slug: "self-hosting-lightcms" },
          },
        },
        authHeaders,
      ),
    );
    expect(readRes.status).toBe(200);
    const readRpc = await parseMcpResponse(readRes);
    const readResult = readRpc.result as {
      structuredContent: { id: string; text: string };
    };
    expect(readResult.structuredContent.id).toBe("self-hosting-lightcms");
    expect(readResult.structuredContent.text).toContain("Configure your environment variables.");
  });

  it("uses authenticated userId for open_content and returns isError on missing docs", async () => {
    const listInstallations = vi.fn(async () => [
      {
        id: "inst-row-1",
        userId: "user-abc",
        installationId: 42,
        accountLogin: "acme",
        accountType: "Organization",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    const getCmsContext = vi.fn(async () => ({
      client: {} as never,
      repository: undefined,
      branch: undefined,
    }));
    const listRepositories = vi.fn(async () => [
      {
        name: "blog",
        fullName: "acme/blog",
        private: false,
        defaultBranch: "main",
      },
    ]);

    const handler = createLightCmsMcpHandler({
      getSession: async () => ({ user: { id: "user-abc" } }),
      listInstallations,
      getCmsContext,
      listRepositories,
      loadDocs: async () => sampleDocs,
    });

    const openRes = await handler(
      mcpPost({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "open_content", arguments: {} },
      }),
    );
    expect(openRes.status).toBe(200);
    const openRpc = await parseMcpResponse(openRes);
    const openStructured = (
      openRpc.result as {
        structuredContent: { repositories: Array<{ fullName: string }> };
      }
    ).structuredContent;
    expect(openStructured.repositories[0]?.fullName).toBe("acme/blog");
    expect(listInstallations).toHaveBeenCalledWith("user-abc");

    const missingRes = await handler(
      mcpPost({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "read_content",
          arguments: { scope: "docs", slug: "does-not-exist" },
        },
      }),
    );
    const missingRpc = await parseMcpResponse(missingRes);
    expect((missingRpc.result as { isError?: boolean }).isError).toBe(true);
  });

  it("serves RFC 9728 protected resource metadata, RFC 8414 auth server metadata, and OIDC discovery", async () => {
    process.env.BETTER_AUTH_URL = "https://www.lightcms.me";
    process.env.BETTER_AUTH_SECRET = "test-secret-for-mcp-metadata-32-chars";
    process.env.DATABASE_URL = "postgres://user:pass@localhost:5432/lightcms";

    const apiMetaReq = new Request("https://www.lightcms.me/.well-known/oauth-protected-resource");
    const apiMetaRes = await getProtectedResource({
      request: apiMetaReq,
    } as never);
    expect(apiMetaRes.status).toBe(200);
    const apiMeta = (await apiMetaRes.json()) as {
      resource: string;
      authorization_servers: string[];
      scopes_supported: string[];
    };
    expect(apiMeta.resource).toBe("https://www.lightcms.me/api/mcp");
    expect(apiMeta.authorization_servers).toEqual(["https://www.lightcms.me"]);
    expect(apiMeta.scopes_supported).toEqual(["mcp:tools"]);

    const rootMetaReq = new Request(
      "https://www.lightcms.me/.well-known/oauth-protected-resource/mcp",
    );
    const rootMetaRes = await getProtectedResourceSubpath({
      request: rootMetaReq,
    } as never);
    expect(rootMetaRes.status).toBe(200);
    const rootMeta = (await rootMetaRes.json()) as { resource: string };
    expect(rootMeta.resource).toBe("https://www.lightcms.me/mcp");

    const authServerReq = new Request(
      "https://www.lightcms.me/.well-known/oauth-authorization-server",
    );
    const authServerRes = await getAuthServerMeta({
      request: authServerReq,
    } as never);
    expect(authServerRes.status).toBe(200);
    const authServerMeta = (await authServerRes.json()) as {
      issuer: string;
      authorization_endpoint: string;
      token_endpoint: string;
      registration_endpoint?: string;
      client_id_metadata_document_supported?: boolean;
      code_challenge_methods_supported: string[];
    };
    expect(authServerMeta.issuer).toBe("https://www.lightcms.me");
    expect(authServerMeta.authorization_endpoint).toBe(
      "https://www.lightcms.me/api/auth/oauth2/authorize",
    );
    expect(authServerMeta.token_endpoint).toBe("https://www.lightcms.me/api/auth/oauth2/token");
    expect(authServerMeta.registration_endpoint).toBe(
      "https://www.lightcms.me/api/auth/oauth2/register",
    );
    expect(authServerMeta.client_id_metadata_document_supported).toBe(true);
    expect(authServerMeta.code_challenge_methods_supported).toEqual(["S256"]);

    const oidcReq = new Request("https://www.lightcms.me/.well-known/openid-configuration");
    const oidcRes = await getOpenIdMeta({ request: oidcReq } as never);
    expect(oidcRes.status).toBe(200);
    const oidcMeta = (await oidcRes.json()) as {
      issuer: string;
      jwks_uri: string;
      userinfo_endpoint: string;
    };
    expect(oidcMeta.issuer).toBe("https://www.lightcms.me");
    expect(oidcMeta.jwks_uri).toBe("https://www.lightcms.me/api/auth/jwks");
    expect(oidcMeta.userinfo_endpoint).toBe("https://www.lightcms.me/api/auth/oauth2/userinfo");

    const corsRes = await optionsProtectedResource({
      request: apiMetaReq,
    } as never);
    expect(corsRes.status).toBe(200);
    expect(corsRes.headers.get("access-control-allow-origin")).toBe("*");

    const authCorsRes = await optionsAuthServerMeta({
      request: authServerReq,
    } as never);
    expect(authCorsRes.status).toBe(200);
    expect(authCorsRes.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("challenges unauthenticated /api/mcp requests via requireMcpAuth with RFC 9728 metadata", async () => {
    process.env.BETTER_AUTH_URL = "https://www.lightcms.me";
    process.env.BETTER_AUTH_SECRET = "test-secret-for-mcp-metadata-32-chars";
    process.env.DATABASE_URL = "postgres://user:pass@localhost:5432/lightcms";

    const handler = createLightCmsMcpHandler({
      resource: "https://www.lightcms.me/api/mcp",
    });

    const response = await handler(mcpPost({ jsonrpc: "2.0", id: 1, method: "initialize" }));
    expect(response.status).toBe(401);
    const challenge = response.headers.get("www-authenticate") ?? "";
    expect(challenge).toContain("Bearer");
    expect(challenge).toContain("resource_metadata=");
    expect(challenge).toContain("mcp:tools");
  });
});
