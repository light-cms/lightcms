<script lang="ts">
import Minus from "@lucide/svelte/icons/minus";
import Plus from "@lucide/svelte/icons/plus";
import { LANDING_FAQ_ITEMS } from "#lib/faq";

let openItem = $state<string>("what-is-lightcms");

function toggleItem(id: string): void {
	if (openItem === id) {
		openItem = "";
		return;
	}
	openItem = id;
}
</script>

<section class="mx-auto max-w-3xl space-y-8" aria-labelledby="faq-section-title">
  <div class="space-y-2 text-center">
    <h2
      id="faq-section-title"
      class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl lg:text-4xl"
    >
      Frequently asked questions about LightCMS
    </h2>
    <p class="text-sm leading-relaxed text-surface-700-300 sm:text-base">
      Common answers about Git based editing, plain Markdown with frontmatter, static site
      generators, OpenAI compatible integrations, and self hosting.
    </p>
  </div>

  <div class="divide-y divide-surface-200-800 border-y border-surface-200-800">
    {#each LANDING_FAQ_ITEMS as item (item.id)}
      {const isOpen = $derived(openItem === item.id)}
      {const panelId = $derived(`faq-panel-${item.id}`)}
      <div>
        <h3>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onclick={() => toggleItem(item.id)}
            class="flex min-h-14 w-full items-center justify-between gap-4 rounded-none px-2 py-4 text-left text-sm font-medium text-surface-950-50 transition-colors hover:preset-tonal sm:text-base"
          >
            <span>{item.question}</span>
            <span class="shrink-0 text-surface-700-300" aria-hidden="true">
              {#if isOpen}
                <Minus size={16} />
              {:else}
                <Plus size={16} />
              {/if}
            </span>
          </button>
        </h3>
        <div
          id={panelId}
          hidden={!isOpen}
          class="px-2 pb-5 pt-0 text-sm leading-relaxed text-surface-700-300"
        >
          {item.answer}
        </div>
      </div>
    {/each}
  </div>
</section>
