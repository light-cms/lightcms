<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import ChevronDown from "@lucide/svelte/icons/chevron-down";
import ChevronRight from "@lucide/svelte/icons/chevron-right";
import Copy from "@lucide/svelte/icons/copy";
import FileCode from "@lucide/svelte/icons/file-code";
import Link from "@lucide/svelte/icons/link";
import { DropdownMenu } from "bits-ui";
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
  <nav
    aria-label="Breadcrumb"
    class="flex items-center gap-1.5 font-mono text-xs text-surface-700-300"
  >
    <span class="tracking-wide uppercase">{section}</span>
    <ChevronRight size={12} class="opacity-50" />
    <span class="font-semibold text-surface-950-50">{title}</span>
  </nav>

  <DropdownMenu.Root>
    <DropdownMenu.Trigger
      class="btn btn-xs preset-outlined-surface-200-800 h-7 gap-1.5 px-2.5 font-mono font-semibold shadow-xs hover:preset-tonal"
    >
      <FileCode size={13} class="text-primary-600-400" />
      <span>LLM</span>
      <ChevronDown size={12} class="opacity-70" />
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        side="bottom"
        align="end"
        sideOffset={4}
        class="card bg-surface-50-950 border border-surface-200-800 z-50 w-56 p-1 font-sans shadow-xl outline-none"
      >
        <DropdownMenu.Group>
          <DropdownMenu.GroupHeading
            class="px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider opacity-70"
          >
            {m.docs_llm_actions()}
          </DropdownMenu.GroupHeading>
          <DropdownMenu.Item
            onSelect={() => handleActionSelect("copy-llm")}
            class="flex cursor-pointer items-center rounded px-2 py-1.5 data-[highlighted]:preset-tonal"
          >
            <span class="flex items-center gap-2 text-xs">
              {#if copied}
                <Check size={14} class="text-success-500" />
                <span class="font-semibold text-success-500">{m.docs_copied()}</span>
              {:else}
                <Copy size={14} class="opacity-70" />
                <span>{m.docs_copy_llm()}</span>
              {/if}
            </span>
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => handleActionSelect("copy-link")}
            class="flex cursor-pointer items-center rounded px-2 py-1.5 data-[highlighted]:preset-tonal"
          >
            <span class="flex items-center gap-2 text-xs">
              <Link size={14} class="opacity-70" />
              <span>{m.docs_copy_link()}</span>
            </span>
          </DropdownMenu.Item>
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
</div>
