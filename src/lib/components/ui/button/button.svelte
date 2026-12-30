<script lang="ts">
import { Button as ButtonPrimitive } from "bits-ui";
import { cn } from "#lib/utils";
import { type ButtonProps, buttonVariants } from "./button";

let {
	class: className,
	variant = "default",
	size = "default",
	ref = $bindable(null),
	href = undefined,
	type = "button",
	disabled,
	children,
	...restProps
}: ButtonProps = $props();
</script>

{#if href}
  <ButtonPrimitive.Root
    bind:ref
    data-slot="button"
    class={cn(buttonVariants({ variant, size }), className)}
    {href}
    {disabled}
    {...restProps}
  >
    {@render children?.()}
  </ButtonPrimitive.Root>
{:else}
  <ButtonPrimitive.Root
    bind:ref
    data-slot="button"
    class={cn(buttonVariants({ variant, size }), className)}
    {type}
    {disabled}
    {...restProps}
  >
    {@render children?.()}
  </ButtonPrimitive.Root>
{/if}
