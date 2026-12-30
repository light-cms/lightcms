<script lang="ts">
import {
	type AccordionMultipleProps,
	Accordion as AccordionPrimitive,
	type AccordionRootSingleProps,
} from "bits-ui";
import { cn } from "#lib/utils";

let {
	ref = $bindable(null),
	value = $bindable(),
	type = "single",
	class: className,
	...restProps
}: AccordionPrimitive.RootProps = $props();
</script>

{#if type === "multiple"}
  <AccordionPrimitive.Root
    bind:ref
    bind:value={() => (Array.isArray(value) ? value : []), (v) => (value = v)}
    type="multiple"
    data-slot="accordion"
    class={cn("w-full", className)}
    {...restProps as Omit<AccordionMultipleProps, "type" | "value" | "ref" | "class">}
  />
{:else}
  <AccordionPrimitive.Root
    bind:ref
    bind:value={() => (typeof value === "string" ? value : ""), (v) => (value = v)}
    type="single"
    data-slot="accordion"
    class={cn("w-full", className)}
    {...restProps as Omit<AccordionRootSingleProps, "type" | "value" | "ref" | "class">}
  />
{/if}
