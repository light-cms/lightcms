<script lang="ts">
import { Search } from "@lucide/svelte";
import Menu from "@lucide/svelte/icons/menu";
import X from "@lucide/svelte/icons/x";
import { Dialog, Portal } from "@skeletonlabs/skeleton-svelte";
import { DocSearchModal, DocSidebar } from "#lib/components/docs";
import DocTableOfContents from "#lib/components/docs/DocTableOfContents.svelte";
import * as m from "#lib/i18n/messages";
import { page } from "$app/state";
import type { LayoutData } from "./$types";

let { data, children }: { data: LayoutData; children: any } = $props();

let searchOpen = $state(false);
let mobileMenuOpen = $state(false);

const sections = $derived(data.sections ?? []);
const headings = $derived(page.data.headings ?? []);
const currentSlug = $derived(page.data.slug ?? "");

function _closeMobileMenu(): void {
	mobileMenuOpen = false;
}
</script>

<DocSearchModal bind:open={searchOpen} {sections} />

<!-- Docs Sub-Header / Secondary Toolbar -->
<div class="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-surface-200-800 pb-4">
	<div class="flex items-center gap-2">
		<button
			type="button"
			class="btn btn-sm preset-outlined-surface-200-800 h-8 gap-1.5 px-2.5 lg:hidden text-xs"
			onclick={() => (mobileMenuOpen = true)}
			aria-label={m.docs_open_navigation_label()}
		>
			<Menu size={15} />
			<span class="font-mono text-xs">{m.docs_menu()}</span>
		</button>
	</div>

	<div class="flex items-center gap-2">
		<!-- Command Search input trigger -->
		<button
			type="button"
			onclick={() => (searchOpen = true)}
			class="btn btn-sm preset-outlined-surface-200-800 group h-8 w-44 sm:w-64 justify-between px-3 text-xs hover:preset-tonal"
			aria-label={m.docs_search_label()}
		>
			<span class="flex items-center gap-2 truncate">
				<Search size={13} class="text-primary-600-400 transition-transform group-hover:scale-110" />
				<span class="truncate opacity-75">{m.docs_search_placeholder()}</span>
			</span>
			<kbd class="kbd hidden sm:inline-flex font-mono text-[10px]">⌘K</kbd>
		</button>

		<span class="badge preset-outlined-surface-200-800 hidden md:inline-flex font-mono text-[11px]">
			v0.1.1
		</span>

		<a
			href="https://github.com/light-cms/lightcms"
			target="_blank"
			rel="noreferrer noopener"
			aria-label="LightCMS GitHub repository"
			class="btn-icon btn-icon-sm preset-outlined-surface-200-800 hover:preset-tonal"
		>
			<img
				src="https://cdn.jsdelivr.net/npm/simple-icons@16.38.1/icons/github.svg"
				alt="GitHub Logo"
				class="h-4 w-4"
			/>
		</a>
	</div>
</div>

<!-- Main 3-Column Documentation Container -->
<div class="relative flex w-full gap-8 lg:gap-10">
	<aside
		class="sticky top-20 hidden h-[calc(100vh-6.5rem)] w-60 xl:w-64 shrink-0 overflow-y-auto pr-3 pb-8 scrollbar-thin lg:block"
	>
		<DocSidebar {sections} />
	</aside>

	<main class="min-w-0 flex-1 max-w-3xl xl:max-w-4xl pb-16">
		{@render children()}
	</main>

	<aside
		class="sticky top-20 hidden h-[calc(100vh-6.5rem)] w-56 xl:w-60 shrink-0 overflow-y-auto pl-2 pb-8 scrollbar-thin xl:block"
	>
		{#if headings.length > 0}
			<DocTableOfContents {headings} slug={currentSlug} />
		{/if}
	</aside>
</div>

<!-- Mobile Navigation Drawer -->
<Dialog open={mobileMenuOpen} onOpenChange={(details) => (mobileMenuOpen = details.open)}>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/60 backdrop-blur-xs lg:hidden" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex justify-start lg:hidden">
			<Dialog.Content
				class="card bg-surface-50-950 border-r border-surface-200-800 flex h-dvh w-72 flex-col rounded-none p-6 shadow-2xl"
			>
				<div class="mb-6 flex items-center justify-between">
					<div class="flex items-center gap-2">
						<span class="grid size-7 place-items-center rounded-lg preset-filled font-black text-xs">
							LC
						</span>
						<Dialog.Title class="font-bold text-sm">{m.docs_title()}</Dialog.Title>
					</div>
					<Dialog.CloseTrigger class="btn-icon btn-icon-sm hover:preset-tonal" aria-label="Close menu">
						<X size={16} />
					</Dialog.CloseTrigger>
				</div>

				<div class="flex-1 overflow-y-auto pr-1">
					<DocSidebar {sections} onLinkClick={_closeMobileMenu} />
				</div>

				<div class="mt-6 border-t border-surface-200-800 pt-4 text-xs opacity-70">
					<p class="font-mono text-[10px] uppercase tracking-wide">LightCMS Docs</p>
				</div>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
