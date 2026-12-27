import { App as GitHubApp, Octokit } from "octokit";

const AppOctokit = Octokit.defaults({
  retry: {
    // 409 is a SHA/resource conflict and will never succeed on blind retry.
    doNotRetry: [400, 401, 403, 404, 409, 410, 422, 451],
  },
});

type GitHubAppInstance = InstanceType<typeof GitHubApp>;

export function getGitHubApp(): GitHubAppInstance {
  return new GitHubApp({
    appId: process.env.GITHUB_APP_ID!,
    privateKey: process.env.GITHUB_PRIVATE_KEY!,
    Octokit: AppOctokit,
  });
}
