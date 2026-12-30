<script lang="ts">
import { Textarea as TextareaPrimitive } from "bits-ui";
import { cn } from "#lib/utils";

type Props = TextareaPrimitive.RootProps & {
	"data-slot"?: string;
};

let {
	ref = $bindable(null),
	value = $bindable(""),
	class: className,
	"data-slot": dataSlot = "textarea",
	...restProps
}: Props = $props();
</script>

<TextareaPrimitive.Root
  bind:ref
  data-slot={dataSlot}
  class={cn(
    "rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:bg-input/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 flex field-sizing-content min-h-16 w-full outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
    className,
  )}
  bind:value
  {...restProps}
/>
