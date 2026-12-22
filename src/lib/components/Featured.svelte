<script lang="ts">
import XIcon from "@lucide/svelte/icons/x";

import { Dialog } from "bits-ui";
import FeaturedPop from "#lib/components/FeaturedPop.svelte";

let open = $state(false);
</script>

<Dialog.Root bind:open={open}>
  <Dialog.Trigger class="btn btn-sm preset-outlined-surface-200-800 bg-surface-100-900 min-h-11 px-4 py-2 text-sm font-semibold hover:preset-tonal">
    Featured on
  </Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
    <Dialog.Content class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-4 p-6 shadow-xl">
        <header class="flex items-center justify-between">
          <Dialog.Title class="text-lg font-bold">Featured on</Dialog.Title>
          <Dialog.Close class="btn-icon hover:preset-tonal self-start" aria-label="Close">
            <XIcon class="size-4" />
          </Dialog.Close>
        </header>
        <div class="flex flex-col items-center gap-4">
          <FeaturedPop />
        </div>
  </Dialog.Content>
</Dialog.Portal>
</Dialog.Root>
