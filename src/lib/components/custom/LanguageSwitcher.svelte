<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import Languages from "@lucide/svelte/icons/languages";
import { Popover, Portal } from "@skeletonlabs/skeleton-svelte";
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
	{open}
	positioning={{ placement: "bottom-end" }}
	onOpenChange={(details) => {
		open = details.open;
		if (!details.open) {
			searchQuery = "";
		}
	}}
>
	<Popover.Trigger
		aria-label={triggerAriaLabel}
		title={m.language_switcher_label()}
		class="btn btn-sm min-h-11 min-w-11 gap-1.5 text-xs font-semibold hover:preset-tonal"
	>
		<Languages size={15} />
		<span class="max-w-16 truncate font-mono uppercase">{currentMeta.code}</span>
	</Popover.Trigger>
	<Portal>
		<Popover.Positioner class="z-50">
			<Popover.Content
				class="card bg-surface-50-950 border border-surface-200-800 max-h-80 w-64 space-y-1.5 overflow-y-auto p-2 shadow-xl"
			>
				<div class="flex items-center justify-between px-2 py-1 text-xs font-semibold">
					<Popover.Title>{m.language_label()}</Popover.Title>
					<span class="font-mono text-[10px] uppercase opacity-70">{currentMeta.code}</span>
				</div>
				<div class="px-1">
					<label for="language-search-input" class="visually-hidden">Search languages</label>
					<input
						id="language-search-input"
						type="text"
						placeholder="Search languages..."
						bind:value={searchQuery}
						class="input field-xs"
					/>
				</div>
				<hr class="hr" />
				<div class="flex flex-col gap-0.5">
					{#each visibleLocales as loc (loc)}
						{const meta = $derived(localeMetadata[loc])}
						{const isActive = $derived(currentLocale === loc)}
						<button
							type="button"
							onclick={() => switchLocale(loc)}
							class={cn(
								"btn btn-sm w-full justify-between gap-2 px-2.5 text-xs font-normal",
								isActive ? "preset-tonal-primary font-bold text-primary" : "hover:preset-tonal",
							)}
						>
							<span class="flex min-w-0 items-center gap-2 truncate">
								<span class="w-10 shrink-0 text-left font-mono text-[11px] font-bold uppercase opacity-70">
									{meta.code}
								</span>
								<span class="truncate">{meta.nativeLabel}</span>
								{#if meta.label !== meta.nativeLabel}
									<span class="truncate text-[11px] opacity-70">({meta.label})</span>
								{/if}
							</span>
							{#if isActive}
								<Check size={14} class="ml-1 shrink-0 text-primary" />
							{/if}
						</button>
					{/each}
				</div>
			</Popover.Content>
		</Popover.Positioner>
	</Portal>
</Popover>
