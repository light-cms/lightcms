<script lang="ts">
import { Progress } from "bits-ui";
import { fade } from "svelte/transition";
</script>

<div
  transition:fade={{ duration: 150 }}
  class="flex items-center gap-2 rounded-lg border border-border bg-popover px-3 py-2 text-xs font-medium text-popover-foreground shadow-lg"
  role="status"
>
  <Progress.Root
    value={null}
    aria-label="Drafting text"
    class="size-3.5 animate-spin rounded-full border-2 border-primary border-r-transparent"
  />
  <span>Drafting…</span>
</div>
