<script lang="ts">
import GitFork from "@lucide/svelte/icons/git-fork";
import Plus from "@lucide/svelte/icons/plus";
import XIcon from "@lucide/svelte/icons/x";
import { Dialog, Portal, Progress } from "@skeletonlabs/skeleton-svelte";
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

<Dialog open={dialogOpen} onOpenChange={(details) => (dialogOpen = details.open)}>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
			<Dialog.Content class="card bg-surface-50-950 border border-surface-200-800 w-full max-w-md space-y-4 p-6 shadow-xl">
				<header class="flex items-start justify-between gap-4">
					<div class="space-y-1">
						<Dialog.Title class="flex items-center gap-2 text-lg font-bold">
							<GitFork size={16} class="text-primary-500" />
							{m.branch_dialog_title()}
						</Dialog.Title>
						<Dialog.Description class="text-sm opacity-75">
							Branch <span class="font-mono font-semibold text-surface-950-50">{repository}</span> to safely
							edit, review, and commit changes.
						</Dialog.Description>
					</div>
					<Dialog.CloseTrigger class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
						<XIcon class="size-4" />
					</Dialog.CloseTrigger>
				</header>
				<form class="space-y-4" onsubmit={submit}>
					<label class="label">
						<span class="label-text">{m.branch_dialog_name_label()}</span>
						<input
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
					</label>
					<div class="space-y-2">
						<label class="label">
							<span class="label-text">{m.branch_dialog_from_label()}</span>
							<input
								id="create-branch-from"
								name="from"
								class="input"
								placeholder="main, a tag, or a commit SHA"
								bind:value={sourceRef}
								autocomplete="off"
								required
							/>
						</label>
						{#if sortedBranches.length > 0}
							<div class="flex flex-wrap items-center gap-1.5 pt-1">
								<span class="text-[11px] font-semibold opacity-70">Quick pick:</span>
								{#each sortedBranches.slice(0, 6) as branch (branch.name)}
									<button
										type="button"
										class="btn btn-xs font-mono {sourceRef === branch.name
											? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset'
											: 'preset-outlined-surface-200-800 hover:preset-tonal'}"
										onclick={() => (sourceRef = branch.name)}
									>
										{branch.name}
										{#if branch.isDefault}
											<span class="text-[9px] font-bold text-primary-500 uppercase ml-1">default</span>
										{/if}
									</button>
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
						<button
							type="button"
							class="btn preset-outlined-surface-200-800"
							onclick={() => (dialogOpen = false)}
							disabled={submitting}
						>
							{m.action_cancel()}
						</button>
						<button type="submit" class="btn preset-filled gap-2" disabled={submitting}>
							{#if submitting}
								<Progress class="w-fit items-center" value={null}>
									<Progress.Circle class="[--size:--spacing(4)] [--thickness:2px]">
										<Progress.CircleTrack />
										<Progress.CircleRange />
									</Progress.Circle>
								</Progress>
								{m.branch_dialog_submitting()}
							{:else}
								<Plus size={15} />
								{m.branch_dialog_submit()}
							{/if}
						</button>
					</footer>
				</form>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
