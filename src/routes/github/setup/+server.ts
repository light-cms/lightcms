import { type Cookies, error, isHttpError, redirect } from "@sveltejs/kit";
import { db } from "#lib/server/db";
import { githubInstallation } from "#lib/server/db/github.schema";
import { getGitHubApp } from "#lib/server/github-app";
import { verifyGitHubInstallState } from "#lib/server/github-install-state";
import {
  canClientAdministerInstallation,
  canUserAdministerInstallation,
  exchangeInstallationOAuthCode,
  getAccountLogin,
  type InstallationOAuthResult,
} from "#lib/server/github-user-access";
import { captureServerEvent } from "#lib/server/posthog";
import type { RequestHandler } from "./$types";

const INSTALL_STATE_COOKIE = "lightcms_github_install_state";
const SETUP_ROUTE_PATH = "/github/setup";
const SETUP_FAILED_MESSAGE =
  "GitHub installation setup failed. Verify the GitHub App configuration and try again.";

function parseInstallationId(raw: string | null): number | null {
  if (raw === null) return null;
  if (!/^[0-9]+$/.test(raw)) return null;

  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed)) return null;
  if (parsed <= 0) return null;

  return parsed;
}

function buildAuthRedirectTarget(installationId: number | null): string {
  if (installationId === null) {
    return "/auth";
  }
  const setupNext = `${SETUP_ROUTE_PATH}?installation_id=${installationId}`;
  return `/auth?next=${encodeURIComponent(setupNext)}`;
}

async function consumeInstallState(
  cookies: Cookies,
  url: URL,
  userId: string,
  webhookSecret: string,
): Promise<boolean> {
  const receivedState = url.searchParams.get("state") ?? "";
  const cookieState = cookies.get(INSTALL_STATE_COOKIE) ?? "";

  const isValid = await verifyGitHubInstallState(cookieState, receivedState, userId, webhookSecret);
  cookies.delete(INSTALL_STATE_COOKIE, { path: SETUP_ROUTE_PATH });

  return isValid;
}

async function authorizeSetup(
  userId: string,
  installationId: number,
  isStateValid: boolean,
  oauthResult: InstallationOAuthResult,
): Promise<void> {
  if (oauthResult.status === "conflict" && !isStateValid) {
    throw error(403, "This GitHub account is already linked to a different LightCMS user.");
  }

  if (isStateValid) return;

  if (oauthResult.status === "authorized") {
    const canAdministerWithOAuth = await canClientAdministerInstallation(
      oauthResult.client,
      oauthResult.githubAccountId,
      installationId,
    );
    if (canAdministerWithOAuth) return;
  }

  const canAdminister = await canUserAdministerInstallation(userId, installationId);
  if (canAdminister) return;

  throw error(
    403,
    "Sign in with the GitHub account that can administer this installation, or re-authenticate your GitHub account.",
  );
}

async function syncInstallationRecord(userId: string, installationId: number): Promise<void> {
  try {
    const response = await getGitHubApp().octokit.rest.apps.getInstallation({
      installation_id: installationId,
    });
    const accountLogin = getAccountLogin(response.data.account);
    if (!accountLogin) {
      throw error(500, "The GitHub installation account could not be identified.");
    }

    await db
      .insert(githubInstallation)
      .values({ userId, installationId, accountLogin })
      .onConflictDoUpdate({
        target: [githubInstallation.userId, githubInstallation.installationId],
        set: { accountLogin },
      });
  } catch (cause) {
    if (isHttpError(cause)) throw cause;
    console.error("GitHub setup failed:", cause);
    throw error(500, SETUP_FAILED_MESSAGE);
  }
}

export const GET: RequestHandler = async ({ cookies, locals, url }) => {
  const installationId = parseInstallationId(url.searchParams.get("installation_id"));

  if (!locals.session) {
    throw redirect(302, buildAuthRedirectTarget(installationId));
  }

  const oauthCode = url.searchParams.get("code");
  let oauthResult: InstallationOAuthResult = { status: "unavailable" };
  if (oauthCode) {
    oauthResult = await exchangeInstallationOAuthCode(locals.session.userId, oauthCode);
  }

  if (url.searchParams.get("setup_action") === "request") {
    throw redirect(303, "/cms");
  }

  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw error(500, SETUP_FAILED_MESSAGE);
  }

  const isStateValid = await consumeInstallState(
    cookies,
    url,
    locals.session.userId,
    webhookSecret,
  );

  if (installationId === null) {
    throw error(400, "A valid GitHub installation ID is required.");
  }

  await authorizeSetup(locals.session.userId, installationId, isStateValid, oauthResult);
  await syncInstallationRecord(locals.session.userId, installationId);
  await captureServerEvent(locals.session.userId, "github_installation_completed");

  throw redirect(303, "/cms");
};
