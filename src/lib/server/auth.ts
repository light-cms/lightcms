import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { jwt, magicLink } from "better-auth/plugins";
import { bearer } from "better-auth/plugins/bearer";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { db } from "#lib/server/db";
import * as schema from "#lib/server/db/schema";
import { sendMail } from "#lib/utils/mail";
// import { agentAuth } from "@better-auth/agent-auth";
import { getRequestEvent } from "$app/server";

// const DEV_ORIGIN = "http://localhost:5173";

// function parseList(value: string | undefined): string[] {
//   if (!value) {
//     return [];
//   }
//
//   return value
//     .split(",")
//     .map((entry) => entry.trim())
//     .filter((entry) => entry.length > 0);
// }

export function resolveAuthOrigin(): string {
  const configuredURL = process.env.BETTER_AUTH_URL;
  if (!configuredURL) {
    throw new Error(
      "BETTER_AUTH_URL is not set. Set it to this app's public origin (http://localhost:5173 in local development).",
    );
  }
  return new URL(configuredURL).origin;
}

function resolveAuthURLs() {
  const origin = resolveAuthOrigin();
  const rpID = "lightcms.me";
  return {
    baseURL: origin,
    origin,
    rpID,
  };
}

export function resolveMcpResources(): { apiMcp: string; rootMcp: string } {
  const { origin } = resolveAuthURLs();
  return {
    apiMcp: `${origin}/api/mcp`,
    rootMcp: `${origin}/mcp`,
  };
}

function createAuth() {
  const { baseURL, rpID } = resolveAuthURLs();
  const mcpResources = {
    apiMcp: `${baseURL}/api/mcp`,
    rootMcp: `${baseURL}/mcp`,
  };

  return betterAuth({
    appName: "LightCMS",
    database: drizzleAdapter(db, {
      provider: "pg",
      schema,
    }),
    baseURL,
    secret: process.env.BETTER_AUTH_SECRET!,
    disabledPaths: ["/token"],
    onAPIError: {
      errorURL: "/auth",
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["github"],
      },
    },
    advanced: {
      trustedProxyHeaders: true,
    },
    socialProviders: {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID!,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      },
    },

    plugins: [
      magicLink({
        expiresIn: 60 * 10,
        async sendMagicLink({ email, url }) {
          await sendMail({
            to: email,
            subject: "Sign in to LightCMS",
            text: `Use this secure link to sign in to LightCMS: ${url}\n\nThis link expires in 10 minutes.`,
            html: `
              <p>Use this secure link to sign in to LightCMS:</p>
              <p><a href="${url}">Sign in to LightCMS</a></p>
              <p>This link expires in 10 minutes.</p>
            `,
          });
        },
      }),

      passkey({
        rpName: "LightCMS",
        rpID,
        origin: process.env.BETTER_AUTH_ORIGIN,
        authenticatorSelection: {
          residentKey: "preferred",
          userVerification: "preferred",
        },
      }),

      bearer(),

      jwt({
        disableSettingJwtHeader: true,
        jwt: {
          issuer: baseURL,
        },
      }),

      mcp({
        loginPage: "/auth",
        consentPage: "/auth/consent",
        resource: mcpResources.apiMcp,
        resources: [mcpResources.apiMcp, mcpResources.rootMcp],
        scopes: ["openid", "profile", "email", "offline_access", "mcp:tools"],
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
        clientRegistrationDefaultScopes: ["openid", "profile", "offline_access", "mcp:tools"],
        clientRegistrationDefaultResources: [mcpResources.apiMcp, mcpResources.rootMcp],
      }),

      cimd({
        fetchClientMetadataResource,
        metadataProfile: "mcp-2026-07-28",
      }),
      sveltekitCookies(() => getRequestEvent()),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | null = null;

export function getAuth(): ReturnType<typeof createAuth> {
  if (!instance) {
    instance = createAuth();
  }
  return instance;
}
