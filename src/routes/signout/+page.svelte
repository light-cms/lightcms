<script lang="ts">
import ArrowLeft from "@lucide/svelte/icons/arrow-left";
import { authClient, signOut } from "#lib/auth-client";
import { localizeHref } from "#lib/i18n";
import * as m from "#lib/i18n/messages";
import { goto } from "$app/navigation";
import { Button } from "bits-ui";

let _isSigningOut = $state(true);
let _errorMessage = $state<string>("");

$effect(() => {
	let cancelled = false;
	const timeoutId = setTimeout(() => {
		if (!cancelled) {
			_isSigningOut = false;
			goto("/", { refreshAll: true, replace: true });
		}
	}, 5000);
	(async () => {
		try {
			await signOut();
			await new Promise((resolve) => setTimeout(resolve, 300));

			if (cancelled) return;
			const session = await authClient.getSession();

			if (cancelled) return;

			if (!session.data) {
				const { isPostHogInitialized } = await import("../../hooks.client");
				if (isPostHogInitialized()) {
					(await import("posthog-js")).default.reset();
				}
				_isSigningOut = false;
				await goto("/", { refreshAll: true, replace: true });
			} else {
				_errorMessage =
					"Still signed in? Click 'Continue' to go to the homepage.";
				_isSigningOut = false;
			}
		} catch (err) {
			console.error("Sign out error:", err);
			if (!cancelled) {
				_errorMessage =
					"Something went wrong. You can try again or continue manually.";
				_isSigningOut = false;
			}
		}
	})();
	return () => {
		cancelled = true;
		clearTimeout(timeoutId);
	};
});
</script>

<section
  class="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 text-center"
>
  <span
    class="grid size-14 place-items-center rounded-2xl preset-tonal-primary shadow-xs"
  >
    <ArrowLeft size={28} />
  </span>

  {#if _errorMessage}
    <h1 class="text-2xl font-bold text-surface-950-50">{_errorMessage}</h1>
  {:else}
    <h1 class="text-2xl font-bold text-surface-950-50">{m.signout_title()}</h1>
  {/if}

  <p class="text-sm text-surface-700-300">
    {#if _errorMessage}
      {_errorMessage}
    {:else}
      {m.signout_redirecting()}
    {/if}
  </p>

  {#if !_isSigningOut}
    <Button.Root
      class="btn btn-sm preset-filled-primary-500 mt-2 text-xs font-semibold shadow-xs"
      href={localizeHref("/")}
    >
      {m.signout_continue()}
    </Button.Root>
  {/if}
</section>
