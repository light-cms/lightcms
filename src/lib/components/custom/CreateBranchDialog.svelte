<script lang="ts">
import GitFork from "@lucide/svelte/icons/git-fork";
import Plus from "@lucide/svelte/icons/plus";
import XIcon from "@lucide/svelte/icons/x";
import { Button, Dialog, Input, Label, Progress } from "bits-ui";
import { untrack } from "svelte";
import * as m from "#lib/i18n/messages";
import { createLightCmsClient } from "#lib/orpc-client";

interface BranchOption {
	name: string;
	isDefault?: boolean;
}

interface Props {
	open?: boolean;
	installationId: number;
	repository: string;
	branches: BranchOption[];
	activeBranch?: string;
	defaultBranch?: string;
	onCreated?: (branchName: string) => void;
}

let {
	open: dialogOpen = $bindable(false),
	installationId,
	repository,
	branches,
	activeBranch,
	defaultBranch,
	onCreated,
}: Props = $props();

let newBranchName = $state("");
const initialSource = untrack(() => defaultBranch ?? activeBranch ?? "main");
let sourceRef = $state(initialSource);
let submitting = $state(false);
let errorMessage = $state("");

$effect(() => {
	if (dialogOpen) {
		newBranchName = "";
		sourceRef = defaultBranch ?? activeBranch ?? "main";
		errorMessage = "";
	}
});

const sortedBranches = $derived(
	[...branches].sort((left, right) => {
		if (left.isDefault && !right.isDefault) return -1;
		if (!left.isDefault && right.isDefault) return 1;
		return left.name.localeCompare(right.name);
	}),
);

async function submit(event: SubmitEvent) {
	event.preventDefault();
	if (submitting) return;
	const name = newBranchName.trim();
	const from = sourceRef.trim();
	if (!name) {
		errorMessage = "Enter a name for the new branch.";
		return;
	}
	if (!from) {
		errorMessage = "Choose a source branch or ref to branch from.";
		return;
	}
	submitting = true;
	errorMessage = "";
	try {
		const client = createLightCmsClient();
		await client.cms.createBranch({
			installationId,
			repository,
			name,
			from,
		});
		dialogOpen = false;
		onCreated?.(name);
	} catch (cause) {
		if (cause instanceof Error) {
			errorMessage = cause.message;
		} else if (typeof cause === "string") {
			errorMessage = cause;
		} else {
			errorMessage = "Could not create the branch.";
		}
	} finally {
		submitting = false;
	}
}
</script>

<Dialog.Root bind:open={dialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
    <Dialog.Content
      class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 p-6 shadow-xl"
    >
      <header class="flex items-start justify-between gap-4">
        <div class="space-y-1">
          <Dialog.Title class="flex items-center gap-2 text-lg font-bold">
            <GitFork size={16} class="text-primary-500" />
            {m.branch_dialog_title()}
          </Dialog.Title>
          <Dialog.Description class="text-sm opacity-75">
            Branch <span class="font-mono font-semibold text-surface-950-50">{repository}</span> to
            safely edit, review, and commit changes.
          </Dialog.Description>
        </div>
        <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
          <XIcon class="size-4" />
        </Dialog.Close>
      </header>
      <form class="space-y-4" onsubmit={submit}>
        <Label.Root class="label" for="create-branch-name">
          <span class="label-text">{m.branch_dialog_name_label()}</span>
          <Input.Root
            id="create-branch-name"
            name="name"
            class="input"
            placeholder="e.g. feature/new-section"
            bind:value={newBranchName}
            autocomplete="off"
            required
          />
          <p class="text-[11px] opacity-70">
            Use lowercase letters, numbers, slashes, dots, dashes, or underscores. Must not already
            exist.
          </p>
        </Label.Root>
        <div class="space-y-2">
          <Label.Root class="label" for="create-branch-from">
            <span class="label-text">{m.branch_dialog_from_label()}</span>
            <Input.Root
              id="create-branch-from"
              name="from"
              class="input"
              placeholder="main, a tag, or a commit SHA"
              bind:value={sourceRef}
              autocomplete="off"
              required
            />
          </Label.Root>
          {#if sortedBranches.length > 0}
            <div class="flex flex-wrap items-center gap-1.5 pt-1">
              <span class="text-[11px] font-semibold opacity-70">Quick pick:</span>
              {#each sortedBranches.slice(0, 6) as branch (branch.name)}
                <Button.Root
                  type="button"
                  class="btn btn-xs font-mono {sourceRef === branch.name
                    ? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset'
                    : 'preset-outlined-surface-200-800 hover:preset-tonal'}"
                  onclick={() => (sourceRef = branch.name)}
                >
                  {branch.name}
                  {#if branch.isDefault}
                    <span class="text-[9px] font-bold text-primary-500 uppercase ml-1">
                      default
                    </span>
                  {/if}
                </Button.Root>
              {/each}
            </div>
          {/if}
        </div>
        {#if errorMessage}
          <p class="card preset-tonal-error px-3 py-2 text-xs font-semibold" role="alert">
            {errorMessage}
          </p>
        {/if}
        <footer class="flex justify-end gap-2 pt-2">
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
                aria-label={m.branch_dialog_submitting()}
                class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
              />
              {m.branch_dialog_submitting()}
            {:else}
              <Plus size={15} />
              {m.branch_dialog_submit()}
            {/if}
          </Button.Root>
        </footer>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
