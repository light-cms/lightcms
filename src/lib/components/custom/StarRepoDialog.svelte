<script lang="ts">
import Star from "@lucide/svelte/icons/star";
import Users from "@lucide/svelte/icons/users";
import XIcon from "@lucide/svelte/icons/x";
import { Dialog, Portal } from "@skeletonlabs/skeleton-svelte";
import * as m from "#lib/i18n/messages";
import { SITE } from "#lib/seo";

interface Props {
	open?: boolean;
}

let { open: dialogOpen = $bindable(false) }: Props = $props();

function dismissDialog(): void {
	try {
		localStorage.setItem("lightcms-star-dialog-dismissed", "true");
	} catch {
		/* ignore storage errors */
	}
	dialogOpen = false;
}
</script>

<Dialog
	open={dialogOpen}
	onOpenChange={(details) => {
		dialogOpen = details.open;
		if (!details.open) {
			try {
				localStorage.setItem("lightcms-star-dialog-dismissed", "true");
			} catch {
				/* ignore storage errors */
			}
		}
	}}
>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
			<Dialog.Content class="card bg-surface-50-950 border border-surface-200-800 w-full max-w-md space-y-4 p-6 shadow-xl">
				<header class="flex items-start justify-between gap-4">
					<div class="space-y-1">
						<Dialog.Title class="flex items-center gap-2 text-lg font-bold">
							<Star size={16} class="text-warning-500" />
							{m.star_dialog_title()}
						</Dialog.Title>
						<Dialog.Description class="text-sm opacity-75">
							{m.star_dialog_desc()}
						</Dialog.Description>
					</div>
					<Dialog.CloseTrigger class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
						<XIcon class="size-4" />
					</Dialog.CloseTrigger>
				</header>
				<div class="space-y-3 py-2">
					<a
						href={SITE.repository}
						target="_blank"
						rel="noopener noreferrer"
						class="btn preset-outlined-surface-200-800 w-full justify-start gap-2 hover:preset-tonal"
						onclick={dismissDialog}
					>
						<img
							src="https://cdn.jsdelivr.net/npm/simple-icons@16.38.1/icons/github.svg"
							alt="GitHub Logo"
							class="h-4 w-4"
						/>
						{m.star_dialog_star()}
					</a>
					<a
						href="https://github.com/light-cms"
						target="_blank"
						rel="noopener noreferrer"
						class="btn preset-outlined-surface-200-800 w-full justify-start gap-2 hover:preset-tonal"
						onclick={dismissDialog}
					>
						<Users size={16} />
						{m.star_dialog_follow()}
					</a>
				</div>
				<footer class="flex justify-end">
					<button type="button" class="btn hover:preset-tonal" onclick={dismissDialog}>
						{m.star_dialog_later()}
					</button>
				</footer>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
