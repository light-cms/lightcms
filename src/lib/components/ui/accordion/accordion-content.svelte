<script lang="ts">
import { Accordion as AccordionPrimitive } from "bits-ui";
import { cn, type WithoutChild } from "#lib/utils";

let {
	ref = $bindable(null),
	class: className,
	children,
	...restProps
}: WithoutChild<AccordionPrimitive.ContentProps> = $props();
</script>

<AccordionPrimitive.Content
  bind:ref
  data-slot="accordion-content"
  class={cn("overflow-hidden text-sm text-muted-foreground", className)}
  {...restProps}
>
  <div class="pt-0 pb-5 leading-relaxed">
    {@render children?.()}
  </div>
</AccordionPrimitive.Content>
