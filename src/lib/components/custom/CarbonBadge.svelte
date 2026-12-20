<script lang="ts">
import { onMount } from "svelte";
import { localizeHref } from "#lib/i18n";
import { browser } from "$app/env";

interface Props {
	dark?: boolean;
}

let { dark = undefined }: Props = $props();

let isDark = $state<boolean>(false);
let badgeState = $state<"loading" | "ready" | "error">("loading");

onMount(() => {
	let mediaQuery: MediaQueryList | null = null;

	function handleChange(event: MediaQueryListEvent): void {
		isDark = event.matches;
	}

	if (dark === undefined) {
		if (window.matchMedia) {
			mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
			isDark = mediaQuery.matches;
			mediaQuery.addEventListener("change", handleChange);
		}
	} else {
		isDark = dark;
	}

	return () => {
		if (mediaQuery !== null) {
			mediaQuery.removeEventListener("change", handleChange);
		}
	};
});

function loadBadgeScript(): void {
	if (!browser || badgeState === "ready") return;

	const existingScript = document.querySelector<HTMLScriptElement>(
		'script[src*="website-carbon-badges"]',
	);
	if (existingScript) {
		badgeState = "ready";
		return;
	}

	const script = document.createElement("script");
	script.src =
		"https://cdn.jsdelivr.net/npm/website-carbon-badges@1.1.3/b.min.js";
	script.defer = true;
	script.onload = () => {
		badgeState = "ready";
	};
	script.onerror = () => {
		badgeState = "error";
	};
	document.head.appendChild(script);
}

$effect(() => {
	loadBadgeScript();
});
</script>

{#if badgeState === "error"}
  <a
    href={localizeHref("/docs/building-a-greener-web")}
    class="inline-flex min-h-11 items-center rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
  >
    Static site carbon guide
  </a>
{:else}
  <div id="wcb" class={{ carbonbadge: true, "min-h-11": true, "wcb-d": isDark }}></div>
{/if}
