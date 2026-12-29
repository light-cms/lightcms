import { App as GitHubApp, Octokit } from "octokit";

const AppOctokit = Octokit.defaults({
  retry: {
    // 409 is a SHA/resource conflict and will never succeed on blind retry.
    doNotRetry: [400, 401, 403, 404, 409, 410, 422, 451],
  },
});

type GitHubAppInstance = InstanceType<typeof GitHubApp>;

let cachedApp: GitHubAppInstance | null = null;
let cachedAppKey = "";

/**
 * Returns a shared GitHubApp instance per credential pair so warm serverless
 * instances reuse Octokit's installation token cache instead of re-authenticating
 * on every request.
 */
export function getGitHubApp(): GitHubAppInstance {
  const appId = process.env.GITHUB_APP_ID!;
  const privateKey = process.env.GITHUB_PRIVATE_KEY!;
  const clientId = process.env.GITHUB_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim() ?? "";
  const key = `${appId}\0${privateKey}\0${clientId}\0${clientSecret}`;

  if (cachedApp && cachedAppKey === key) {
    return cachedApp;
  }

  cachedApp = new GitHubApp({
    appId,
    privateKey,
    ...(clientId.length > 0 && clientSecret.length > 0
      ? { oauth: { clientId, clientSecret } }
      : {}),
    Octokit: AppOctokit,
  });
  cachedAppKey = key;

  return cachedApp;
}
