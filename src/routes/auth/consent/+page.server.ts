import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { fail, redirect } from "@sveltejs/kit";
import { getAuth } from "#lib/server/auth";
import type { Actions, PageServerLoad } from "./$types";

function extractSignedQueryString(url: URL): string {
  const params = url.searchParams;
  const signedKeys = new Set(["sig", "ba_param", ...params.getAll("ba_param")]);
  const filtered = new URLSearchParams();
  for (const [key, value] of params.entries()) {
    if (signedKeys.has(key)) {
      filtered.append(key, value);
    }
  }
  return filtered.toString();
}

async function verifySignedQuery(rawQuery: string): Promise<URLSearchParams | null> {
  if (!rawQuery) {
    return null;
  }
  const { secret } = await getAuth().$context;
  const valid = await verifyOAuthQueryParams(rawQuery, secret);
  if (!valid) {
    return null;
  }
  return new URLSearchParams(rawQuery);
}

function safeHttpsLink(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) {
    return null;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function formatRedirectTarget(rawRedirectUri: string | null): string {
  if (!rawRedirectUri) {
    return "Unknown destination";
  }
  try {
    const parsed = new URL(rawRedirectUri);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.host;
    }
    return rawRedirectUri;
  } catch {
    return rawRedirectUri;
  }
}

function extractClientIdHost(clientId: string): string | null {
  try {
    const parsed = new URL(clientId);
    if (parsed.protocol === "https:") {
      return parsed.host;
    }
  } catch {
    return null;
  }
  return null;
}

function parseScopes(scopeStr: string | null): string[] {
  if (!scopeStr) {
    return [];
  }
  return scopeStr
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export const load: PageServerLoad = async ({ locals, request, url }) => {
  if (!locals.session) {
    throw redirect(302, `/auth${url.search}`);
  }

  const rawSignedQuery = extractSignedQueryString(url);
  const verifiedParams = await verifySignedQuery(rawSignedQuery);
  if (!verifiedParams) {
    return {
      valid: false as const,
      error: "This authorization request is invalid or has expired.",
    };
  }

  const clientId = verifiedParams.get("client_id");
  if (!clientId) {
    return {
      valid: false as const,
      error: "Missing client identifier in authorization request.",
    };
  }

  try {
    const client = await getAuth().api.getOAuthClientPublic({
      query: { client_id: clientId },
      headers: request.headers,
    });

    const scopes = parseScopes(verifiedParams.get("scope"));

    return {
      valid: true as const,
      oauthQuery: rawSignedQuery,
      clientId,
      clientIdHost: extractClientIdHost(clientId),
      clientName: client.client_name ?? null,
      clientUri: safeHttpsLink(client.client_uri),
      tosUri: safeHttpsLink(client.tos_uri),
      policyUri: safeHttpsLink(client.policy_uri),
      redirectTarget: formatRedirectTarget(verifiedParams.get("redirect_uri")),
      scopes,
      userEmail: locals.user?.email ?? null,
    };
  } catch (cause) {
    console.error("Failed to load OAuth client for consent:", cause);
    return {
      valid: false as const,
      error: "Could not load the requesting application.",
    };
  }
};

export const actions: Actions = {
  default: async ({ locals, request }) => {
    if (!locals.session) {
      return fail(401, {
        error: "Sign in to respond to this authorization request.",
      });
    }

    const formData = await request.formData();
    const rawQuery = formData.get("oauth_query");
    const oauthQuery = typeof rawQuery === "string" ? rawQuery : "";
    const verified = await verifySignedQuery(oauthQuery);
    if (!verified) {
      return fail(400, {
        error: "This authorization request is invalid or has expired.",
      });
    }

    const decision = formData.get("decision");
    const accept = decision === "approve";
    const requestedScopes = parseScopes(verified.get("scope"));
    const selectedScopes = formData
      .getAll("scopes")
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0);
    if (accept && requestedScopes.length > 0 && selectedScopes.length === 0) {
      return fail(400, {
        error: "Select at least one permission or deny access.",
      });
    }
    const scope = selectedScopes.length > 0 ? selectedScopes.join(" ") : undefined;

    let redirectUrl: string;
    try {
      const response = await getAuth().api.oauth2Consent({
        body: {
          accept,
          scope,
          oauth_query: oauthQuery,
        },
        headers: request.headers,
      });
      redirectUrl = response.url;
    } catch (cause) {
      console.error("OAuth consent submission failed:", cause);
      return fail(500, { error: "Could not complete authorization consent." });
    }

    throw redirect(303, redirectUrl, { external: true });
  },
};
