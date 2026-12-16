import { describe, expect, it } from "vite-plus/test";
import { createGitHubInstallState, verifyGitHubInstallState } from "./github-install-state";

const TEST_SECRET = "test-webhook-secret";

describe("github-install-state", () => {
  it("creates and verifies a valid install state", async () => {
    const state = await createGitHubInstallState("user-123", TEST_SECRET);

    expect(state.split(".")).toHaveLength(3);
    await expect(verifyGitHubInstallState(state, state, "user-123", TEST_SECRET)).resolves.toBe(
      true,
    );
  });

  it("supports UTF-8 user IDs", async () => {
    const userId = "user-üñîçødë-🚀";
    const state = await createGitHubInstallState(userId, TEST_SECRET);

    await expect(verifyGitHubInstallState(state, state, userId, TEST_SECRET)).resolves.toBe(true);
  });

  it("rejects mismatched user IDs or secrets", async () => {
    const state = await createGitHubInstallState("user-123", TEST_SECRET);

    await expect(
      verifyGitHubInstallState(state, state, "different-user", TEST_SECRET),
    ).resolves.toBe(false);
    await expect(verifyGitHubInstallState(state, state, "user-123", "wrong-secret")).resolves.toBe(
      false,
    );
  });

  it("rejects tampered, mismatched, or malformed states", async () => {
    const state = await createGitHubInstallState("user-123", TEST_SECRET);
    const otherState = await createGitHubInstallState("user-123", TEST_SECRET);
    const [nonce, encodedUserId, signature] = state.split(".");
    let flippedChar = "A";
    if (signature.startsWith("A")) {
      flippedChar = "B";
    }
    const tamperedState = `${nonce}.${encodedUserId}.${flippedChar}${signature.slice(1)}`;

    await expect(
      verifyGitHubInstallState(state, otherState, "user-123", TEST_SECRET),
    ).resolves.toBe(false);
    await expect(
      verifyGitHubInstallState(tamperedState, tamperedState, "user-123", TEST_SECRET),
    ).resolves.toBe(false);
    await expect(
      verifyGitHubInstallState("invalid", "invalid", "user-123", TEST_SECRET),
    ).resolves.toBe(false);
    await expect(verifyGitHubInstallState("", state, "user-123", TEST_SECRET)).resolves.toBe(false);
  });

  it("throws when creating state with an empty secret", async () => {
    await expect(createGitHubInstallState("user-123", "")).rejects.toThrow(
      "GitHub webhook secret is required to create install state.",
    );
  });
});
