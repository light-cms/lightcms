import { and, eq } from "drizzle-orm";
import { Octokit } from "octokit";
import { getAuth } from "#lib/server/auth";
import { db } from "#lib/server/db";
import { account, user } from "#lib/server/db/auth.schema";
import { githubInstallation } from "#lib/server/db/github.schema";
import { getGitHubApp } from "#lib/server/github-app";

type GitHubAccountRef = { id?: number | bigint; login?: string; slug?: string } | null | undefined;

export function getAccountLogin(accountRef: GitHubAccountRef): string {
  if (!accountRef) return "";
  if (typeof accountRef.login === "string" && accountRef.login) return accountRef.login;
  if (typeof accountRef.slug === "string" && accountRef.slug) return accountRef.slug;
  return "";
}

function parseOptionalDate(raw: unknown): Date | null {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return null;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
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

export async function canClientAdministerInstallation(
  client: Octokit,
  githubAccountId: string,
  installationId: number,
): Promise<boolean> {
  if (await isPersonalInstallationOwner(githubAccountId, installationId)) {
    return true;
  }

  try {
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

  return canClientAdministerInstallation(
    new Octokit({ auth: accessToken }),
    githubAccount.accountId,
    installationId,
  );
}

export type InstallationOAuthResult =
  | { status: "authorized"; githubAccountId: string; client: Octokit }
  | { status: "conflict" }
  | { status: "unavailable" };

export async function exchangeInstallationOAuthCode(
  userId: string,
  code: string,
): Promise<InstallationOAuthResult> {
  const trimmedCode = code.trim();
  if (!trimmedCode) {
    return { status: "unavailable" };
  }

  const app = getGitHubApp();
  if (!app.oauth) {
    return { status: "unavailable" };
  }

  try {
    const { authentication } = await app.oauth.createToken({
      code: trimmedCode,
    });
    const client = new Octokit({ auth: authentication.token });
    const { data: githubUser } = await client.rest.users.getAuthenticated();
    const githubAccountId = String(githubUser.id);
    const refreshToken =
      "refreshToken" in authentication ? (authentication.refreshToken ?? null) : null;
    const accessTokenExpiresAt = parseOptionalDate(
      "expiresAt" in authentication ? authentication.expiresAt : null,
    );
    const refreshTokenExpiresAt = parseOptionalDate(
      "refreshTokenExpiresAt" in authentication ? authentication.refreshTokenExpiresAt : null,
    );

    const existingByProvider = await db.query.account.findFirst({
      where: and(eq(account.providerId, "github"), eq(account.accountId, githubAccountId)),
      columns: { id: true, userId: true },
    });

    if (existingByProvider && existingByProvider.userId !== userId) {
      return { status: "conflict" };
    }

    if (existingByProvider) {
      await db
        .update(account)
        .set({
          accessToken: authentication.token,
          refreshToken,
          accessTokenExpiresAt,
          refreshTokenExpiresAt,
        })
        .where(eq(account.id, existingByProvider.id));
    } else {
      const existingUserGitHub = await db.query.account.findFirst({
        where: and(eq(account.userId, userId), eq(account.providerId, "github")),
        columns: { id: true, accountId: true },
      });

      if (existingUserGitHub && existingUserGitHub.accountId !== githubAccountId) {
        return { status: "conflict" };
      }

      if (!existingUserGitHub) {
        await db.insert(account).values({
          id: crypto.randomUUID(),
          accountId: githubAccountId,
          providerId: "github",
          userId,
          accessToken: authentication.token,
          refreshToken,
          accessTokenExpiresAt,
          refreshTokenExpiresAt,
        });
      }
    }

    if (typeof githubUser.avatar_url === "string" && githubUser.avatar_url.trim().length > 0) {
      await db.update(user).set({ image: githubUser.avatar_url.trim() }).where(eq(user.id, userId));
    }

    return { status: "authorized", githubAccountId, client };
  } catch (error) {
    console.warn("Failed to exchange GitHub installation OAuth code:", error);
    return { status: "unavailable" };
  }
}

export async function getUserGitHubAvatar(userId: string): Promise<string | null> {
  const existingUser = await db.query.user.findFirst({
    where: eq(user.id, userId),
    columns: { image: true },
  });

  const githubAccount = await db.query.account.findFirst({
    where: and(eq(account.userId, userId), eq(account.providerId, "github")),
    columns: {
      id: true,
      accountId: true,
      accessToken: true,
    },
  });

  if (!githubAccount) {
    const image = existingUser?.image?.trim();
    return image && image.length > 0 ? image : null;
  }

  const accessToken = await resolveGitHubAccessToken(
    userId,
    githubAccount.id,
    githubAccount.accessToken,
  );

  if (accessToken) {
    try {
      const client = new Octokit({ auth: accessToken });
      const { data: githubUser } = await client.rest.users.getAuthenticated();
      const avatarUrl = githubUser.avatar_url?.trim();
      if (avatarUrl) {
        if (existingUser?.image !== avatarUrl) {
          await db.update(user).set({ image: avatarUrl }).where(eq(user.id, userId));
        }
        return avatarUrl;
      }
    } catch {
      // Fall back to canonical GitHub avatar URL by numeric user ID.
    }
  }

  if (/^[0-9]+$/.test(githubAccount.accountId)) {
    return `https://avatars.githubusercontent.com/u/${githubAccount.accountId}`;
  }

  const image = existingUser?.image?.trim();
  return image && image.length > 0 ? image : null;
}
