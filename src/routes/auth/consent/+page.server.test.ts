import { isRedirect } from "@sveltejs/kit";
import { serializeSignedCookie } from "better-call";
import { drizzle } from "drizzle-orm/postgres-js";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import * as schema from "#lib/server/db/schema";

const { mockClient, state } = vi.hoisted(() => {
  const state = {
    consents: [] as Array<Record<string, unknown>>,
    verifications: [] as Array<Record<string, unknown>>,
    resources: [
      {
        id: "res_1",
        identifier: "https://www.lightcms.me/api/mcp",
        name: "https://www.lightcms.me/api/mcp",
        access_token_ttl: null,
        refresh_token_ttl: null,
        signing_algorithm: null,
        signing_key_id: null,
        allowed_scopes: null,
        custom_claims: null,
        dpop_bound_access_tokens_required: false,
        disabled: false,
        created_at: new Date(),
        updated_at: new Date(),
        policy_version: 1,
        metadata: null,
      },
      {
        id: "res_2",
        identifier: "https://www.lightcms.me/mcp",
        name: "https://www.lightcms.me/mcp",
        access_token_ttl: null,
        refresh_token_ttl: null,
        signing_algorithm: null,
        signing_key_id: null,
        allowed_scopes: null,
        custom_claims: null,
        dpop_bound_access_tokens_required: false,
        disabled: false,
        created_at: new Date(),
        updated_at: new Date(),
        policy_version: 1,
        metadata: null,
      },
    ] as Array<Record<string, unknown>>,
  };

  function extractColumns(query: string): string[] {
    const selectMatch = query.match(/^select\s+(.+?)\s+from\s+/i);
    if (selectMatch) {
      return selectMatch[1].split(",").map((col) => {
        const parts = col.trim().split(".");
        return parts[parts.length - 1].replace(/"/g, "");
      });
    }
    const returningMatch = query.match(/\s+returning\s+(.+)$/i);
    if (returningMatch) {
      return returningMatch[1].split(",").map((col) => col.trim().replace(/"/g, ""));
    }
    return [];
  }

  function toValuesRows(query: string, records: Array<Record<string, unknown>>) {
    const cols = extractColumns(query);
    return records.map((rec) => cols.map((c) => (c in rec ? rec[c] : null)));
  }

  function parseInsertRow(query: string, tableName: string, params: unknown[]) {
    const pattern = new RegExp(
      `insert into "${tableName}"\\s*\\(([^)]+)\\)\\s*values\\s*\\(([^)]+)\\)`,
      "i",
    );
    const match = query.match(pattern);
    if (!match) {
      return {};
    }
    const colNames = match[1].split(",").map((col) => col.trim().replace(/"/g, ""));
    const valTokens = match[2].split(",").map((tok) => tok.trim());
    const row: Record<string, unknown> = {};
    colNames.forEach((col, index) => {
      const token = valTokens[index];
      if (!token || token === "default") {
        row[col] = null;
        return;
      }
      if (token.startsWith("$")) {
        let val = params[Number(token.slice(1)) - 1] ?? null;
        if (typeof val === "string" && val.startsWith("{") && val.endsWith("}")) {
          const inner = val.slice(1, -1);
          val = inner ? inner.split(",").map((entry) => entry.replace(/^"|"$/g, "")) : [];
        }
        row[col] = val;
      }
    });
    return row;
  }

  const mockClient: unknown = Object.assign(async () => [], {
    unsafe(query: string, params: unknown[]) {
      let records: Record<string, unknown>[] = [];
      if (query.includes('from "session"') || query.includes('update "session"')) {
        records = [
          {
            id: "sess_1",
            expires_at: new Date(Date.now() + 7 * 86400_000),
            token: "tok_1",
            created_at: new Date(),
            updated_at: new Date(),
            ip_address: null,
            user_agent: null,
            user_id: "user_1",
          },
        ];
      } else if (query.includes('from "user"')) {
        records = [
          {
            id: "user_1",
            name: "Test User",
            email: "test@example.com",
            email_verified: true,
            image: null,
            created_at: new Date(),
            updated_at: new Date(),
          },
        ];
      } else if (query.includes('from "oauth_client"')) {
        records = [
          {
            id: "oc_1",
            client_id: "VJKMPwJPVTCHDmQlwuhlqRtynokoQfvU",
            client_secret: null,
            client_discovery_id: null,
            disabled: false,
            skip_consent: false,
            enable_end_session: null,
            subject_type: null,
            scopes: ["openid", "profile", "offline_access", "mcp:tools"],
            client_credentials_scopes: [],
            user_id: null,
            created_at: new Date(),
            updated_at: new Date(),
            name: "MCP Inspector",
            uri: null,
            icon: null,
            contacts: null,
            tos: null,
            policy: null,
            software_id: null,
            software_version: null,
            software_statement: null,
            redirect_uris: ["http://127.0.0.1:6274/oauth/callback"],
            post_logout_redirect_uris: null,
            backchannel_logout_uri: null,
            backchannel_logout_session_required: null,
            token_endpoint_auth_method: "none",
            application_type: "native",
            jwks: null,
            jwks_uri: null,
            grant_types: ["authorization_code", "refresh_token"],
            response_types: ["code"],
            require_pkce: null,
            dpop_bound_access_tokens: false,
            reference_id: null,
            metadata: null,
          },
        ];
      } else if (query.includes('from "oauth_resource"')) {
        const idParam = params[0];
        records = state.resources.filter((resource) => resource.identifier === idParam);
      } else if (query.includes('from "oauth_client_resource"')) {
        records = [
          {
            id: "ocr_1",
            client_id: "VJKMPwJPVTCHDmQlwuhlqRtynokoQfvU",
            resource_id: "https://www.lightcms.me/api/mcp",
            metadata: null,
            created_at: new Date(),
          },
          {
            id: "ocr_2",
            client_id: "VJKMPwJPVTCHDmQlwuhlqRtynokoQfvU",
            resource_id: "https://www.lightcms.me/mcp",
            metadata: null,
            created_at: new Date(),
          },
        ];
      } else if (query.includes('insert into "oauth_consent"')) {
        const row = parseInsertRow(query, "oauth_consent", params);
        state.consents.push(row);
        records = [row];
      } else if (query.includes('from "oauth_consent"')) {
        records = state.consents;
      } else if (query.includes('insert into "verification"')) {
        const row = parseInsertRow(query, "verification", params);
        state.verifications.push(row);
        records = [row];
      }

      const valuesArr = toValuesRows(query, records);
      const promise = Promise.resolve(records) as Promise<unknown> & {
        values: () => Promise<unknown[][]>;
      };
      promise.values = () => Promise.resolve(valuesArr);
      return promise;
    },
    options: { parsers: {}, serializers: {} },
  });
  return { mockClient, state };
});

vi.mock("#lib/server/db", () => ({
  db: drizzle(mockClient as never, { schema }),
}));

vi.mock("$app/server", () => ({
  getRequestEvent: () => ({
    cookies: { set: vi.fn(), get: vi.fn(), delete: vi.fn() },
  }),
}));

import { getAuth } from "#lib/server/auth";
import { actions, load } from "./+page.server";

async function createConsentScenario() {
  process.env.BETTER_AUTH_URL = "https://www.lightcms.me";
  process.env.BETTER_AUTH_SECRET = "super-secret-32-chars-minimum-length";
  process.env.GITHUB_CLIENT_ID = "gh_id";
  process.env.GITHUB_CLIENT_SECRET = "gh_secret";

  const auth = getAuth();
  const ctx = await auth.$context;
  const cookieHeader = (
    await serializeSignedCookie(ctx.authCookies.sessionToken.name, "tok_1", ctx.secret)
  ).split(";")[0];

  const authzRes = await auth.api.oauth2Authorize({
    query: {
      response_type: "code",
      redirect_uri: "http://127.0.0.1:6274/oauth/callback",
      scope: "mcp:tools offline_access",
      state: "d991de5a5da8c45d1aa0639a38497c12ab2ee041f8f9d732a68808e0ebb372c9",
      client_id: "VJKMPwJPVTCHDmQlwuhlqRtynokoQfvU",
      prompt: "consent",
      code_challenge: "5TAr9534zmZZDd7JFxK9W55RlnmPj6XFjCmBAoMI1Lo",
      code_challenge_method: "S256",
      resource: "https://www.lightcms.me/mcp",
    },
    body: {},
    headers: new Headers({
      accept: "application/json",
      cookie: cookieHeader,
    }),
  });

  const consentUrl = new URL(authzRes.url, "https://www.lightcms.me");
  const locals = {
    session: { id: "sess_1", userId: "user_1", token: "tok_1" },
    user: { id: "user_1", email: "test@example.com" },
  };
  const loadRes = await load({
    locals,
    request: new Request(consentUrl.toString(), {
      headers: { cookie: cookieHeader },
    }),
    url: consentUrl,
  } as never);

  if (!loadRes || !loadRes.valid) {
    throw new Error(`Expected valid consent load, got error: ${loadRes?.error}`);
  }

  return { cookieHeader, consentUrl, loadRes, locals };
}

async function captureRedirect(fn: () => unknown) {
  try {
    await fn();
  } catch (thrown) {
    if (isRedirect(thrown)) {
      return thrown;
    }
    throw thrown;
  }
  throw new Error("Expected action to throw a SvelteKit redirect");
}

describe("/auth/consent", () => {
  beforeEach(() => {
    state.consents = [];
    state.verifications = [];
  });

  it("redirects to the external OAuth callback URL when consent is approved", async () => {
    const { cookieHeader, consentUrl, loadRes, locals } = await createConsentScenario();

    const formBody = new URLSearchParams();
    formBody.set("oauth_query", loadRes.oauthQuery);
    formBody.append("scopes", "mcp:tools");
    formBody.append("scopes", "offline_access");
    formBody.set("decision", "approve");

    const postRequest = new Request(consentUrl.toString(), {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: "https://www.lightcms.me",
        cookie: cookieHeader,
      },
      body: formBody.toString(),
    });

    const redirected = await captureRedirect(() =>
      actions.default({
        locals,
        request: postRequest,
      } as never),
    );

    expect(redirected.status).toBe(303);
    const location = new URL(redirected.location);
    expect(location.origin).toBe("http://127.0.0.1:6274");
    expect(location.pathname).toBe("/oauth/callback");
    expect(location.searchParams.get("code")).toBeTruthy();
    expect(location.searchParams.get("state")).toBe(
      "d991de5a5da8c45d1aa0639a38497c12ab2ee041f8f9d732a68808e0ebb372c9",
    );
    expect(location.searchParams.get("iss")).toBe("https://www.lightcms.me");
    expect(state.consents).toHaveLength(1);
    expect(state.verifications).toHaveLength(1);
  });

  it("redirects to the external OAuth callback URL with access_denied when consent is denied", async () => {
    const { cookieHeader, consentUrl, loadRes, locals } = await createConsentScenario();

    const formBody = new URLSearchParams();
    formBody.set("oauth_query", loadRes.oauthQuery);
    formBody.set("decision", "deny");

    const postRequest = new Request(consentUrl.toString(), {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: "https://www.lightcms.me",
        cookie: cookieHeader,
      },
      body: formBody.toString(),
    });

    const redirected = await captureRedirect(() =>
      actions.default({
        locals,
        request: postRequest,
      } as never),
    );

    expect(redirected.status).toBe(303);
    const location = new URL(redirected.location);
    expect(location.origin).toBe("http://127.0.0.1:6274");
    expect(location.pathname).toBe("/oauth/callback");
    expect(location.searchParams.get("error")).toBe("access_denied");
    expect(state.consents).toHaveLength(0);
  });

  it("rejects approval when scopes were requested but none are selected", async () => {
    const { cookieHeader, consentUrl, loadRes, locals } = await createConsentScenario();

    const formBody = new URLSearchParams();
    formBody.set("oauth_query", loadRes.oauthQuery);
    formBody.set("decision", "approve");

    const postRequest = new Request(consentUrl.toString(), {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: "https://www.lightcms.me",
        cookie: cookieHeader,
      },
      body: formBody.toString(),
    });

    const result = await actions.default({
      locals,
      request: postRequest,
    } as never);

    expect(result).toMatchObject({
      status: 400,
      data: { error: "Select at least one permission or deny access." },
    });
    expect(state.consents).toHaveLength(0);
  });
});
