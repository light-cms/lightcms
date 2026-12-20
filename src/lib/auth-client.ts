import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { passkeyClient } from "@better-auth/passkey/client";
import { magicLinkClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/svelte";

export const authClient = createAuthClient({
  plugins: [magicLinkClient(), passkeyClient(), oauthProviderClient()],
});

export const { signIn, signOut, signUp } = authClient;
