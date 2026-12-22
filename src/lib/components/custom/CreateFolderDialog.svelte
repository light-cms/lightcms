<script lang="ts">
import FolderPlus from "@lucide/svelte/icons/folder-plus";
import Sparkles from "@lucide/svelte/icons/sparkles";
import XIcon from "@lucide/svelte/icons/x";
import { Dialog, Portal } from "@skeletonlabs/skeleton-svelte";
import { fromAction } from "svelte/attachments";
import * as m from "#lib/i18n/messages";
import { enhance, type SubmitFunction } from "$app/forms";

interface Props {
	open?: boolean;
	targetPath: string;
	error?: string;
	action?: string;
	title?: string;
	description?: string;
	onSuccess?: () => void;
}

let {
	open: dialogOpen = $bindable(false),
	targetPath,
	error = "",
	action = "?/createFolder",
	title,
	description,
	onSuccess,
}: Props = $props();

const dialogTitle = $derived(title ?? m.folder_dialog_title());

let folderName = $state("");
let submitting = $state(false);

const handleSubmit: SubmitFunction<Record<string, unknown> | undefined, Record<string, unknown> | undefined> = () => {
	submitting = true;
	return async ({ result, update }) => {
		await update();
		submitting = false;
		if (result.type === "redirect" || result.type === "success") {
			dialogOpen = false;
			onSuccess?.();
		}
	};
};

$effect(() => {
	if (dialogOpen) {
		folderName = "";
	}
});
</script>

<Dialog open={dialogOpen} onOpenChange={(details) => (dialogOpen = details.open)}>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
			<Dialog.Content class="card bg-surface-50-950 border border-surface-200-800 w-full max-w-sm space-y-4 p-6 shadow-xl">
				<header class="flex items-start justify-between gap-4">
					<div class="space-y-1">
						<Dialog.Title class="flex items-center gap-2 text-lg font-bold">
							<Sparkles size={16} class="text-primary-500" />
							{dialogTitle}
						</Dialog.Title>
						<Dialog.Description class="text-sm opacity-75">
							{#if description}
								{description}
							{:else}
								Create a folder inside <span class="font-mono font-medium text-surface-950-50">{targetPath}</span>.
							{/if}
						</Dialog.Description>
					</div>
					<Dialog.CloseTrigger class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
						<XIcon class="size-4" />
					</Dialog.CloseTrigger>
				</header>
				<form
					method="POST"
					{action}
					{@attach fromAction(enhance, () => handleSubmit)}
				>
					<div class="py-2">
						<label class="label">
							<span class="label-text">{m.folder_dialog_name_label()}</span>
							<input
								id="create-folder-input"
								name="name"
								class="input"
								placeholder="e.g. tutorials, archive"
								bind:value={folderName}
								required
							/>
						</label>
						{#if error}
							<p class="mt-2 text-xs font-semibold text-error-500">{error}</p>
						{/if}
					</div>
					<footer class="flex justify-end gap-2 pt-3">
						<button
							type="button"
							class="btn preset-outlined-surface-200-800"
							onclick={() => (dialogOpen = false)}
						>
							{m.action_cancel()}
						</button>
						<button type="submit" class="btn preset-filled gap-2" disabled={submitting}>
							<FolderPlus size={15} />
							{m.folder_dialog_submit()}
						</button>
					</footer>
				</form>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
