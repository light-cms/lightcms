<script lang="ts">
import { cn } from "#lib/utils";
import { alertVariants } from "./alert";
import type { HTMLAttributes } from "svelte/elements";
import { type WithElementRef } from "#lib/utils";
import { type AlertVariant } from "./alert";

let {
	ref = $bindable(null),
	class: className,
	variant = "default",
	children,
	...restProps
}: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
	variant?: AlertVariant;
} = $props();
</script>

<div
	bind:this={ref}
	data-slot="alert"
	role="alert"
	class={cn(alertVariants({ variant }), className)}
	{...restProps}
>
	{@render children?.()}
</div>
