<script lang="ts">
import XIcon from "@lucide/svelte/icons/x";
import { Button } from "bits-ui";
import FeaturedPop from "#lib/components/FeaturedPop.svelte";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "#lib/components/ui/dialog";

let open = $state(false);
</script>

<Button.Root
  type="button"
  class="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-input bg-card px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
  onclick={() => (open = true)}
>
  Featured on
</Button.Root>

<Dialog bind:open>
  <DialogContent
    showCloseButton={false}
    class="max-w-lg border border-border bg-card p-6 text-card-foreground shadow-xl"
  >
    <DialogHeader class="flex flex-row items-center justify-between gap-4">
      <DialogTitle class="text-lg font-bold">Featured on</DialogTitle>
      <DialogClose
        class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Close"
      >
        <XIcon class="size-4" />
      </DialogClose>
    </DialogHeader>
    <div class="flex flex-col items-center gap-4">
      <FeaturedPop />
    </div>
  </DialogContent>
</Dialog>
