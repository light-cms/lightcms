<script lang="ts">
import Star from "@lucide/svelte/icons/star";
import Users from "@lucide/svelte/icons/users";
import XIcon from "@lucide/svelte/icons/x";
import { Button } from "bits-ui";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#lib/components/ui/dialog";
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

function handleOpenChange(nextOpen: boolean): void {
	dialogOpen = nextOpen;
	if (!nextOpen) {
		try {
			localStorage.setItem("lightcms-star-dialog-dismissed", "true");
		} catch {
			/* ignore storage errors */
		}
	}
}
</script>

<Dialog open={dialogOpen} onOpenChange={handleOpenChange}>
  <DialogContent
    showCloseButton={false}
    class="max-w-md space-y-4 border border-border bg-card p-6 text-card-foreground shadow-xl"
  >
    <DialogHeader class="flex flex-row items-start justify-between gap-4">
      <div class="space-y-1">
        <DialogTitle class="flex items-center gap-2 text-lg font-bold">
          <Star size={16} class="text-warning-500" />
          {m.star_dialog_title()}
        </DialogTitle>
        <DialogDescription class="text-sm text-muted-foreground">
          {m.star_dialog_desc()}
        </DialogDescription>
      </div>
      <DialogClose
        class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Close"
      >
        <XIcon class="size-4" />
      </DialogClose>
    </DialogHeader>

    <div class="space-y-3 py-2">
      <Button.Root
        href={SITE.repository}
        target="_blank"
        rel="noopener noreferrer"
        class="flex min-h-11 w-full items-center justify-start gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
        onclick={dismissDialog}
      >
        <img
          src="https://cdn.jsdelivr.net/npm/simple-icons@16.38.1/icons/github.svg"
          alt="GitHub Logo"
          class="h-4 w-4"
        />
        {m.star_dialog_star()}
      </Button.Root>
      <Button.Root
        href="https://github.com/light-cms"
        target="_blank"
        rel="noopener noreferrer"
        class="flex min-h-11 w-full items-center justify-start gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
        onclick={dismissDialog}
      >
        <Users size={16} />
        {m.star_dialog_follow()}
      </Button.Root>
    </div>

    <DialogFooter class="flex justify-end bg-transparent p-0 border-0">
      <Button.Root
        type="button"
        class="inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        onclick={dismissDialog}
      >
        {m.star_dialog_later()}
      </Button.Root>
    </DialogFooter>
  </DialogContent>
</Dialog>
