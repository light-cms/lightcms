<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
import { Progress } from "@skeletonlabs/skeleton-svelte";
import * as m from "#lib/i18n/messages";
import { timeAgo } from "#lib/utils/time-ago";

let {
	saving,
	hasUnsavedChanges,
	lastSaved,
}: {
	saving: boolean;
	hasUnsavedChanges: boolean;
	lastSaved: Date | null;
} = $props();
</script>

{#if saving}
  <span class="flex items-center gap-1.5 text-sm font-medium text-primary-600-400">
    <Progress class="w-fit items-center" value={null}>
      <Progress.Circle class="[--size:--spacing(4)] [--thickness:2px]">
        <Progress.CircleTrack />
        <Progress.CircleRange />
      </Progress.Circle>
    </Progress>
    <span class="hidden sm:inline">{m.status_saving()}</span>
  </span>
{:else if hasUnsavedChanges}
  <span class="flex items-center gap-1.5 text-sm font-medium text-warning-500">
    <TriangleAlert class="h-4 w-4" />
    <span class="hidden sm:inline">{m.status_unsaved()}</span>
  </span>
{:else if lastSaved}
  <span class="flex items-center gap-1.5 text-sm font-medium text-success-500">
    <Check class="h-4 w-4" />
    <span class="hidden sm:inline">{m.status_saved()} {timeAgo(lastSaved)}</span>
  </span>
{/if}
