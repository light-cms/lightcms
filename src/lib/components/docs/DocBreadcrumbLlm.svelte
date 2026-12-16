<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import ChevronDown from "@lucide/svelte/icons/chevron-down";
import ChevronRight from "@lucide/svelte/icons/chevron-right";
import Copy from "@lucide/svelte/icons/copy";
import FileCode from "@lucide/svelte/icons/file-code";
import Link from "@lucide/svelte/icons/link";
import { Menu, Portal } from "@skeletonlabs/skeleton-svelte";
import { toast } from "svelte-sonner";
import * as m from "#lib/i18n/messages";

let {
	section = "Get Started",
	title = "Introduction",
	rawMarkdown = "",
}: {
	section: string;
	title: string;
	rawMarkdown?: string;
} = $props();

let copied = $state(false);

async function copyForLlm(): Promise<void> {
	const promptContext = [
		`# Documentation: ${title}`,
		`Section: ${section}`,
		`Source: LightCMS Official Docs`,
		"",
		"Below is the documentation content:",
		"",
		rawMarkdown,
	].join("\n");

	try {
		await navigator.clipboard.writeText(promptContext);
		copied = true;
		toast.success(m.docs_toast_copied_llm());
		setTimeout(() => {
			copied = false;
		}, 2000);
	} catch {
		toast.error(m.docs_toast_copy_failed());
	}
}

async function copyPageLink(): Promise<void> {
	try {
		await navigator.clipboard.writeText(window.location.href);
		toast.success(m.docs_toast_copied_link());
	} catch {
		toast.error(m.docs_toast_copy_link_failed());
	}
}

function handleActionSelect(value: string): void {
	if (value === "copy-llm") {
		void copyForLlm();
		return;
	}
	if (value === "copy-link") {
		void copyPageLink();
	}
}
</script>

<div class="flex items-center justify-between gap-4 py-1">
	<nav aria-label="Breadcrumb" class="flex items-center gap-1.5 font-mono text-xs text-muted-foreground/80">
		<span class="tracking-wide uppercase">{section}</span>
		<ChevronRight size={12} class="text-muted-foreground/40" />
		<span class="font-semibold text-foreground">{title}</span>
	</nav>

	<Menu
		positioning={{ placement: "bottom-end" }}
		onSelect={(details) => handleActionSelect(details.value)}
	>
		<Menu.Trigger
			class="btn btn-xs preset-outlined-surface-200-800 h-7 gap-1.5 px-2.5 font-mono font-semibold shadow-xs hover:preset-tonal"
		>
			<FileCode size={13} class="text-primary" />
			<span>LLM</span>
			<ChevronDown size={12} class="opacity-70" />
		</Menu.Trigger>
		<Portal>
			<Menu.Positioner class="z-50">
				<Menu.Content class="w-56 font-sans">
					<Menu.ItemGroup>
						<Menu.ItemGroupLabel class="font-mono text-[10px] uppercase tracking-wider">
							{m.docs_llm_actions()}
						</Menu.ItemGroupLabel>
						<Menu.Item value="copy-llm">
							<span class="flex items-center gap-2 text-xs">
								{#if copied}
									<Check size={14} class="text-success-500" />
									<span class="font-semibold text-success-500">{m.docs_copied()}</span>
								{:else}
									<Copy size={14} class="opacity-70" />
									<span>{m.docs_copy_llm()}</span>
								{/if}
							</span>
						</Menu.Item>
						<Menu.Item value="copy-link">
							<span class="flex items-center gap-2 text-xs">
								<Link size={14} class="opacity-70" />
								<span>{m.docs_copy_link()}</span>
							</span>
						</Menu.Item>
					</Menu.ItemGroup>
				</Menu.Content>
			</Menu.Positioner>
		</Portal>
	</Menu>
</div>
