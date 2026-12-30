<script lang="ts">
import FolderPlus from "@lucide/svelte/icons/folder-plus";
import Sparkles from "@lucide/svelte/icons/sparkles";
import XIcon from "@lucide/svelte/icons/x";
import { Button, Dialog, Input, Label, Progress } from "bits-ui";
import * as m from "#lib/i18n/messages";

interface Props {
	open?: boolean;
	targetPath: string;
	error?: string;
	title?: string;
	description?: string;
	onCreate: (name: string) => Promise<void>;
	onSuccess?: () => void;
}

let {
	open: dialogOpen = $bindable(false),
	targetPath,
	error = "",
	title,
	description,
	onCreate,
	onSuccess,
}: Props = $props();

const dialogTitle = $derived(title ?? m.folder_dialog_title());

let folderName = $state("");
let submitting = $state(false);
let submitError = $state("");
const errorMessage = $derived(submitError || error);

async function submit(event: SubmitEvent) {
	event.preventDefault();
	if (submitting) return;
	const name = folderName.trim();
	if (!name) {
		submitError = "Folder name is required.";
		return;
	}
	submitting = true;
	submitError = "";
	try {
		await onCreate(name);
		dialogOpen = false;
		onSuccess?.();
	} catch (cause) {
		submitError = cause instanceof Error ? cause.message : String(cause);
	} finally {
		submitting = false;
	}
}

$effect(() => {
	if (dialogOpen) {
		folderName = "";
		submitError = "";
	}
});
</script>

<Dialog.Root bind:open={dialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
    <Dialog.Content
      class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 space-y-4 p-6 shadow-xl"
    >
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
              Create a folder inside
              <span class="font-mono font-medium text-surface-950-50">{targetPath}</span>.
            {/if}
          </Dialog.Description>
        </div>
        <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
          <XIcon class="size-4" />
        </Dialog.Close>
      </header>
      <form onsubmit={submit}>
        <div class="py-2">
          <Label.Root class="label" for="create-folder-input">
            <span class="label-text">{m.folder_dialog_name_label()}</span>
            <Input.Root
              id="create-folder-input"
              name="name"
              class="input"
              placeholder="e.g. tutorials, archive"
              bind:value={folderName}
              required
            />
          </Label.Root>
          {#if errorMessage}
            <p class="mt-2 text-xs font-semibold text-error-500" role="alert">{errorMessage}</p>
          {/if}
        </div>
        <footer class="flex justify-end gap-2 pt-3">
          <Button.Root
            type="button"
            class="btn preset-outlined-surface-200-800"
            onclick={() => (dialogOpen = false)}
            disabled={submitting}
          >
            {m.action_cancel()}
          </Button.Root>
          <Button.Root type="submit" class="btn preset-filled gap-2" disabled={submitting}>
            {#if submitting}
              <Progress.Root
                value={null}
                aria-label="Creating folder"
                class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
              />
            {:else}
              <FolderPlus size={15} />
            {/if}
            {m.folder_dialog_submit()}
          </Button.Root>
        </footer>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
