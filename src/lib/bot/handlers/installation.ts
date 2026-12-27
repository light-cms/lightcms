import { eq } from "drizzle-orm";
import type { Context } from "probot";
import { logBotError } from "./error-handler";

type InstallationPayload = Context<"installation">["payload"];

function resolveAccountLogin(payload: InstallationPayload): string | undefined {
  const account = payload.installation?.account;

  if (account !== undefined && account !== null && "login" in account) {
    const login = account.login;
    if (typeof login === "string" && login.length > 0) {
      return login;
    }
  }

  if (account !== undefined && account !== null && "slug" in account) {
    const slug = account.slug;
    if (typeof slug === "string" && slug.length > 0) {
      return slug;
    }
  }

  const senderLogin = payload.sender?.login;
  if (typeof senderLogin === "string" && senderLogin.length > 0) {
    return senderLogin;
  }

  return undefined;
}

async function deleteInstallationRecords(installationId: number): Promise<void> {
  if (!process.env.DATABASE_URL) {
    return;
  }

  const [{ db }, { githubInstallation }] = await Promise.all([
    import("#lib/server/db"),
    import("#lib/server/db/github.schema"),
  ]);

  await db.delete(githubInstallation).where(eq(githubInstallation.installationId, installationId));
}

export async function handleInstallation(context: Context<"installation">) {
  const { payload, log } = context;
  const accountLogin = resolveAccountLogin(payload);
  const repositoryCount = payload.repositories?.length ?? 0;

  if (payload.action === "created") {
    log.info(
      {
        account: accountLogin,
        repositories: repositoryCount,
      },
      "LightCMS bot installed",
    );
    return;
  }

  if (payload.action === "deleted") {
    const installationId = payload.installation?.id;
    if (
      typeof installationId === "number" &&
      Number.isInteger(installationId) &&
      installationId > 0
    ) {
      try {
        await deleteInstallationRecords(installationId);
      } catch (error) {
        logBotError(context, "Failed to remove deleted GitHub installation records", error);
      }
    }

    log.info(
      {
        account: accountLogin,
        installationId,
      },
      "LightCMS bot uninstalled",
    );
    return;
  }

  log.debug({ action: payload.action }, "Ignoring unsupported installation action");
}
