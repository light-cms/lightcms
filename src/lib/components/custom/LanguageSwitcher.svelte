<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import Languages from "@lucide/svelte/icons/languages";
import { Button, Input, Label } from "bits-ui";
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from "#lib/components/ui/popover";
import { Separator } from "#lib/components/ui/separator";
import {
	getLocale,
	type Locale,
	localeMetadata,
	locales,
	localizeHref,
	setLocale,
} from "#lib/i18n";
import * as m from "#lib/i18n/messages";
import { cn } from "#lib/utils";
import { goto } from "$app/navigation";
import { page } from "$app/state";

const currentLocale = $derived(getLocale());
const currentMeta = $derived(localeMetadata[currentLocale]);

let searchQuery = $state("");
let open = $state(false);

function getFilteredLocales(queryText: string): readonly Locale[] {
	const query = queryText.trim().toLowerCase();
	if (query.length === 0) {
		return locales;
	}
	return locales.filter((loc) => {
		const meta = localeMetadata[loc];
		const matchesCode = meta.code.toLowerCase().includes(query);
		const matchesLabel = meta.label.toLowerCase().includes(query);
		const matchesNative = meta.nativeLabel.toLowerCase().includes(query);
		return matchesCode || matchesLabel || matchesNative;
	});
}

const visibleLocales = $derived(getFilteredLocales(searchQuery));

function getTargetUrl(targetLocale: Locale): string {
	const fullPath = `${page.url.pathname}${page.url.search}${page.url.hash}`;
	return localizeHref(fullPath, { locale: targetLocale });
}

function switchLocale(targetLocale: Locale): void {
	if (targetLocale === currentLocale) {
		open = false;
		searchQuery = "";
		return;
	}
	setLocale(targetLocale);
	const targetUrl = getTargetUrl(targetLocale);
	open = false;
	searchQuery = "";
	goto(targetUrl);
}

const triggerAriaLabel = $derived(
	`${m.language_switcher_label()}: ${currentMeta.nativeLabel}`,
);
</script>

<Popover
  bind:open
  onOpenChange={(isOpen) => {
    if (!isOpen) {
      searchQuery = "";
    }
  }}
>
  <PopoverTrigger
    aria-label={triggerAriaLabel}
    title={m.language_switcher_label()}
    class="btn btn-sm min-h-11 min-w-11 gap-1.5 text-xs font-semibold hover:preset-tonal"
  >
    <Languages size={15} aria-hidden="true" />
    <span class="max-w-16 truncate font-mono uppercase">{currentMeta.code}</span>
  </PopoverTrigger>
  <PopoverContent
    align="end"
    class="max-h-80 w-64 space-y-1.5 overflow-y-auto border border-border bg-popover p-2 text-popover-foreground shadow-xl"
  >
    <div class="flex items-center justify-between px-2 py-1 text-xs font-semibold">
      <PopoverTitle>{m.language_label()}</PopoverTitle>
      <span class="font-mono text-[10px] uppercase opacity-70">{currentMeta.code}</span>
    </div>
    <div class="px-1">
      <Label.Root for="language-search-input" class="visually-hidden">Search languages</Label.Root>
      <Input.Root
        id="language-search-input"
        type="text"
        placeholder="Search languages..."
        bind:value={searchQuery}
        class="input field-xs"
      />
    </div>
    <Separator class="my-1" />
    <div class="flex flex-col gap-0.5">
      {#each visibleLocales as loc (loc)}
        {const meta = $derived(localeMetadata[loc])}
        {const isActive = $derived(currentLocale === loc)}
        <Button.Root
          type="button"
          onclick={() => switchLocale(loc)}
          class={cn(
            "btn btn-sm w-full justify-between gap-2 px-2.5 text-xs font-normal",
            isActive ? "preset-tonal-primary font-bold text-primary" : "hover:preset-tonal",
          )}
        >
          <span class="flex min-w-0 items-center gap-2 truncate">
            <span
              class="w-10 shrink-0 text-left font-mono text-[11px] font-bold uppercase opacity-70"
            >
              {meta.code}
            </span>
            <span class="truncate">{meta.nativeLabel}</span>
            {#if meta.label !== meta.nativeLabel}
              <span class="truncate text-[11px] opacity-70">({meta.label})</span>
            {/if}
          </span>
          {#if isActive}
            <Check size={14} class="ml-1 shrink-0 text-primary" aria-hidden="true" />
          {/if}
        </Button.Root>
      {/each}
    </div>
  </PopoverContent>
</Popover>
