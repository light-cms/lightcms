<script lang="ts">
import { cn } from "#lib/utils";
import { badgeVariants } from "./badge";
import type { HTMLAnchorAttributes } from "svelte/elements";
import { type WithElementRef } from "#lib/utils";
import { type BadgeVariant } from "./badge";

let {
	ref = $bindable(null),
	href,
	class: className,
	variant = "default",
	children,
	...restProps
}: WithElementRef<HTMLAnchorAttributes> & {
	variant?: BadgeVariant;
} = $props();
</script>

<svelte:element
	this={href ? "a" : "span"}
	bind:this={ref}
	data-slot="badge"
	{href}
	class={cn(badgeVariants({ variant }), className)}
	{...restProps}
>
	{@render children?.()}
</svelte:element>
