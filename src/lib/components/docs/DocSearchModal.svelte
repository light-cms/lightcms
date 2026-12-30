<script lang="ts">
import ArrowRight from "@lucide/svelte/icons/arrow-right";
import FileText from "@lucide/svelte/icons/file-text";
import Search from "@lucide/svelte/icons/search";
import X from "@lucide/svelte/icons/x";
import { Button, Dialog, Input } from "bits-ui";
import { localizeHref } from "#lib/i18n";
import * as m from "#lib/i18n/messages";
import type { DocNavSection } from "#lib/server/docs";
import { goto } from "$app/navigation";

let {
	open = $bindable(false),
	sections = [],
}: {
	open: boolean;
	sections: DocNavSection[];
} = $props();

let query = $state("");

$effect(() => {
	if (!open) {
		query = "";
	}
});

const filteredSections = $derived.by(() => {
	const needle = query.trim().toLowerCase();
	if (needle.length === 0) {
		return sections;
	}
	return sections
		.map((section) => ({
			...section,
			items: section.items.filter((item) => {
				const haystack =
					`${item.title} ${section.title} ${item.description}`.toLowerCase();
				return haystack.includes(needle);
			}),
		}))
		.filter((section) => section.items.length > 0);
});

function handleKeydown(event: KeyboardEvent): void {
	if ((event.metaKey || event.ctrlKey) && event.key === "k") {
		event.preventDefault();
		open = !open;
	}
}

function selectDoc(slug: string): void {
	open = false;
	goto(localizeHref(`/docs/${slug}`));
}
</script>

<svelte:window onkeydown={handleKeydown} />

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay
      class="fixed inset-0 z-50 bg-surface-50-950/60 backdrop-blur-xs transition-opacity"
    />
    <Dialog.Content
      class="card bg-surface-50-950 fixed inset-x-4 top-16 z-50 mx-auto w-full max-w-lg overflow-hidden border border-surface-200-800 shadow-2xl sm:top-24"
    >
      <Dialog.Title class="visually-hidden">{m.docs_search_modal_title()}</Dialog.Title>
      <Dialog.Description class="visually-hidden">
        {m.docs_search_modal_description()}
      </Dialog.Description>

      <div class="flex items-center gap-2 border-b border-surface-200-800 px-3 py-2.5">
        <Search size={16} class="shrink-0 opacity-60" />
        <Input.Root
          type="search"
          bind:value={query}
          placeholder={m.docs_search_modal_placeholder()}
          class="input input-ghost flex-1 text-sm"
        />
        <Dialog.Close class="btn-icon btn-icon-xs hover:preset-tonal" aria-label="Close">
          <X size={15} />
        </Dialog.Close>
      </div>

      <div class="max-h-96 overflow-y-auto p-2 space-y-3">
        {#if filteredSections.length === 0}
          <p class="py-8 text-center text-sm opacity-70">
            {m.docs_search_modal_empty()}
          </p>
        {:else}
          {#each filteredSections as section (section.title)}
            <div class="space-y-1">
              <div class="px-2 py-1 font-mono text-[11px] uppercase tracking-wider opacity-60">
                {section.title}
              </div>
              {#each section.items as item (item.slug)}
                <Button.Root
                  type="button"
                  onclick={() => selectDoc(item.slug)}
                  class="btn w-full justify-between gap-3 px-3 py-2.5 text-left text-sm font-normal hover:preset-tonal"
                >
                  <span class="flex items-center gap-2.5 min-w-0">
                    <FileText size={16} class="text-primary-600-400 shrink-0" />
                    <span class="min-w-0 truncate">
                      <span class="block font-medium truncate">{item.title}</span>
                      {#if item.description}
                        <span class="block text-xs opacity-70 truncate">{item.description}</span>
                      {/if}
                    </span>
                  </span>
                  <span class="flex items-center gap-2 shrink-0">
                    {#if item.badge}
                      <span class="badge preset-tonal-primary font-mono text-[10px] uppercase">
                        {item.badge}
                      </span>
                    {/if}
                    <ArrowRight size={13} class="opacity-50" />
                  </span>
                </Button.Root>
              {/each}
            </div>
          {/each}
        {/if}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
