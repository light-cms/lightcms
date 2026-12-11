<script lang="ts">
import { onMount } from "svelte";

function openDemo(): void {
	if (window.Supademo) {
		window.Supademo.open("cmvvdyema01exqmwtg0adiw7p");
	}
}

onMount(() => {
	const existing = document.querySelector(
		'script[src="https://script.supademo.com/supademo.js"]',
	);
	if (existing) {
		return;
	}
	const script = document.createElement("script");
	script.src = "https://script.supademo.com/supademo.js";
	script.async = true;
	document.head.appendChild(script);
});
</script>
<button
  type="button"
  class="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-xs transition-all duration-200 hover:bg-accent hover:text-accent-foreground active:scale-[0.98] sm:w-auto"
  onclick={openDemo}
>
  Try the tour
</button>
