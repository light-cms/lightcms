<script lang="ts">
import { onMount } from "svelte";
import * as m from "#lib/i18n/messages";

const SUPADEMO_ID = "cmvvdyema01exqmwtg0adiw7p";
const SUPADEMO_SCRIPT_SRC = "https://script.supademo.com/supademo.js";

let status = $state<"idle" | "loading" | "ready" | "error">("idle");
let openWhenReady = $state(false);

function handleOpenTour(): void {
	if (typeof window !== "undefined" && window.Supademo) {
		status = "ready";
		window.Supademo.open(SUPADEMO_ID);
		return;
	}

	if (status === "error") {
		return;
	}

	openWhenReady = true;
	status = "loading";
}

onMount(() => {
	if (window.Supademo) {
		status = "ready";
		return;
	}

	const existing = document.querySelector<HTMLScriptElement>(
		`script[src="${SUPADEMO_SCRIPT_SRC}"]`,
	);

	const onScriptLoad = () => {
		if (window.Supademo) {
			status = "ready";
			if (openWhenReady) {
				openWhenReady = false;
				window.Supademo.open(SUPADEMO_ID);
			}
			return;
		}
		status = "error";
		openWhenReady = false;
	};

	const onScriptError = () => {
		status = "error";
		openWhenReady = false;
	};

	if (existing) {
		existing.addEventListener("load", onScriptLoad, { once: true });
		existing.addEventListener("error", onScriptError, { once: true });
		return () => {
			existing.removeEventListener("load", onScriptLoad);
			existing.removeEventListener("error", onScriptError);
		};
	}

	const script = document.createElement("script");
	script.src = SUPADEMO_SCRIPT_SRC;
	script.async = true;
	script.addEventListener("load", onScriptLoad, { once: true });
	script.addEventListener("error", onScriptError, { once: true });
	document.head.appendChild(script);

	return () => {
		script.removeEventListener("load", onScriptLoad);
		script.removeEventListener("error", onScriptError);
	};
});
</script>

<div class="flex flex-col items-start gap-2 sm:w-auto">
  <button
    type="button"
    disabled={status === "loading"}
    aria-busy={status === "loading"}
    class="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-70 sm:w-auto"
    onclick={handleOpenTour}
  >
    {#if status === "loading"}
      Loading tour...
    {:else}
      {m.hero_cta_tour()}
    {/if}
  </button>

  {#if status === "error"}
    <p class="text-xs text-muted-foreground" role="status">
      Guided tour script is unavailable.
      <a href="/demo" class="font-semibold text-primary underline underline-offset-4">
        Open the interactive editor instead
      </a>.
    </p>
  {/if}
</div>
