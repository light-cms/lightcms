<script lang="ts">
import ArrowRight from "@lucide/svelte/icons/arrow-right";
import FileText from "@lucide/svelte/icons/file-text";
import * as Command from "#lib/components/ui/command";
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

function handleOpenChange(nextOpen: boolean): void {
	if (!nextOpen) {
		query = "";
	}
}

function handleKeydown(event: KeyboardEvent): void {
	if ((event.metaKey || event.ctrlKey) && event.key === "k") {
		event.preventDefault();
		const nextOpen = !open;
		open = nextOpen;
		if (!nextOpen) {
			query = "";
		}
	}
}

function selectDoc(slug: string): void {
	open = false;
	query = "";
	goto(localizeHref(`/docs/${slug}`));
}
</script>

<svelte:window onkeydown={handleKeydown} />

<Command.Dialog
  bind:open
  onOpenChange={handleOpenChange}
  title={m.docs_search_modal_title()}
  description={m.docs_search_modal_description()}
  showCloseButton={true}
  class="border border-surface-200-800 bg-surface-50-950 text-surface-950-50 sm:max-w-lg"
>
  <Command.Input
    bind:value={query}
    placeholder={m.docs_search_modal_placeholder()}
    class="min-h-10 text-sm"
  />
  <Command.List class="max-h-96 p-1">
    <Command.Empty class="py-8 text-center text-sm text-surface-700-300">
      {m.docs_search_modal_empty()}
    </Command.Empty>
    {#each sections as section (section.title)}
      <Command.Group heading={section.title}>
        {#each section.items as item (item.slug)}
          <Command.Item
            value={`${item.title} ${section.title} ${item.description} ${item.slug}`}
            onSelect={() => selectDoc(item.slug)}
            class="min-h-11 cursor-pointer justify-between gap-3 px-3 py-2.5 text-sm data-selected:preset-tonal"
          >
            <span class="flex min-w-0 items-center gap-2.5">
              <FileText size={16} class="shrink-0 text-primary-600-400" aria-hidden="true" />
              <span class="min-w-0 truncate">
                <span class="block truncate font-medium">{item.title}</span>
                {#if item.description}
                  <span class="block truncate text-xs text-surface-700-300">
                    {item.description}
                  </span>
                {/if}
              </span>
            </span>
            <span class="flex shrink-0 items-center gap-2">
              {#if item.badge}
                <span class="badge preset-tonal-primary font-mono text-[10px]">
                  {item.badge}
                </span>
              {/if}
              <ArrowRight size={13} class="text-surface-700-300" aria-hidden="true" />
            </span>
          </Command.Item>
        {/each}
      </Command.Group>
    {/each}
  </Command.List>
</Command.Dialog>
