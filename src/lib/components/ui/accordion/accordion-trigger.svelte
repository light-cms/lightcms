<script lang="ts">
import ChevronDown from "@lucide/svelte/icons/chevron-down";
import { Accordion as AccordionPrimitive } from "bits-ui";
import { cn, type WithoutChild } from "#lib/utils";

let {
	ref = $bindable(null),
	class: className,
	level = 3,
	children,
	...restProps
}: WithoutChild<AccordionPrimitive.TriggerProps> & {
	level?: AccordionPrimitive.HeaderProps["level"];
} = $props();
</script>

<AccordionPrimitive.Header {level} class="flex">
  <AccordionPrimitive.Trigger
    bind:ref
    data-slot="accordion-trigger"
    class={cn(
      "flex flex-1 items-center justify-between gap-4 py-4 text-left text-sm font-medium text-foreground transition-colors outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&[data-state=open]>svg]:rotate-180",
      className,
    )}
    {...restProps}
  >
    {@render children?.()}
    <ChevronDown
      class="size-4 shrink-0 text-muted-foreground transition-transform duration-200"
      aria-hidden="true"
    />
  </AccordionPrimitive.Trigger>
</AccordionPrimitive.Header>
