import { redirect } from "@sveltejs/kit";
import { toSvelteKitHandler } from "better-auth/svelte-kit";
import { getAuth } from "#lib/server/auth";
import type { RequestHandler } from "./$types";

function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, "");
  if (trimmed.length === 0) {
    return "/";
  }
  return trimmed;
}

/**
 * Detects GitHub App installation or update callbacks that land on Better
 * Auth's OAuth callback path instead of `/github/setup`.
 */
function isGitHubInstallationCallback(url: URL): boolean {
  if (normalizePathname(url.pathname) !== "/api/auth/callback/github") {
    return false;
  }
  return url.searchParams.has("installation_id") || url.searchParams.has("setup_action");
}

export const GET: RequestHandler = (event) => {
  if (isGitHubInstallationCallback(event.url)) {
    throw redirect(302, `/github/setup${event.url.search}`);
  }
  return toSvelteKitHandler(getAuth())(event);
};

export const POST: RequestHandler = (event) => toSvelteKitHandler(getAuth())(event);
