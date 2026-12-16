import { and, eq } from "drizzle-orm";
import { Octokit } from "octokit";
import { getAuth } from "#lib/server/auth";
import { db } from "#lib/server/db";
import { account } from "#lib/server/db/auth.schema";
import { githubInstallation } from "#lib/server/db/github.schema";
import { getGitHubApp } from "#lib/server/github-app";

type GitHubAccountRef = { id?: number | bigint; login?: string; slug?: string } | null | undefined;

export function getAccountLogin(accountRef: GitHubAccountRef): string {
  if (!accountRef) return "";
  if (typeof accountRef.login === "string" && accountRef.login) return accountRef.login;
  if (typeof accountRef.slug === "string" && accountRef.slug) return accountRef.slug;
  return "";
}

async function resolveGitHubAccessToken(
  userId: string,
  betterAuthAccountId: string,
  storedAccessToken: string | null,
): Promise<string | null> {
  try {
    const tokenResult = await getAuth().api.getAccessToken({
      body: {
        accountId: betterAuthAccountId,
        userId,
      },
    });
    if (tokenResult?.accessToken) {
      return tokenResult.accessToken;
    }
  } catch {
    // Fall back to the stored token when Better Auth refresh is unavailable.
  }

  return storedAccessToken;
}

async function isPersonalInstallationOwner(
  githubAccountId: string,
  installationId: number,
): Promise<boolean> {
  try {
    const response = await getGitHubApp().octokit.rest.apps.getInstallation({
      installation_id: installationId,
    });
    const installation = response.data;
    if (installation.target_type !== "User") {
      return false;
    }
    const accountId = installation.account?.id;
    return typeof accountId === "number" && String(accountId) === githubAccountId;
  } catch {
    return false;
  }
}

export async function canUserAdministerInstallation(userId: string, installationId: number) {
  const existingInstallation = await db.query.githubInstallation.findFirst({
    where: and(
      eq(githubInstallation.userId, userId),
      eq(githubInstallation.installationId, installationId),
    ),
    columns: { installationId: true },
  });
  if (existingInstallation) return true;

  const githubAccount = await db.query.account.findFirst({
    where: and(eq(account.userId, userId), eq(account.providerId, "github")),
    columns: {
      id: true,
      accountId: true,
      accessToken: true,
    },
  });

  if (!githubAccount) return false;

  if (await isPersonalInstallationOwner(githubAccount.accountId, installationId)) {
    return true;
  }

  const accessToken = await resolveGitHubAccessToken(
    userId,
    githubAccount.id,
    githubAccount.accessToken,
  );
  if (!accessToken) return false;

  try {
    const client = new Octokit({ auth: accessToken });
    const installations = await client.paginate(
      client.rest.apps.listInstallationsForAuthenticatedUser,
      { per_page: 100 },
    );
    const installation = installations.find((candidate) => candidate.id === installationId);
    if (!installation) return false;

    const accountLogin = getAccountLogin(installation.account);
    if (!accountLogin) return false;
    if (installation.target_type === "User") {
      const viewer = await client.rest.users.getAuthenticated();
      return viewer.data.login === accountLogin;
    }

    if (installation.target_type === "Organization") {
      try {
        const membership = await client.rest.orgs.getMembershipForAuthenticatedUser({
          org: accountLogin,
        });
        return membership.data.state === "active" && membership.data.role === "admin";
      } catch {
        return false;
      }
    }
  } catch (error) {
    console.error("Error verifying installation administration access:", error);
    return false;
  }

  return false;
}
