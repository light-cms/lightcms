<script lang="ts">
import MediaExtended from "./MediaExtended.svelte";
import type { NodeViewProps } from "@tiptap/core";

const { ...rest }: NodeViewProps = $props();

let mediaRef = $state<HTMLElement>();
</script>

<MediaExtended bind:mediaRef {...rest}>
	{@const node = rest.node}
	<iframe bind:this={mediaRef} class="m-0 w-full" {...node.attrs} title={node.attrs.title ?? 'Embedded content'}> </iframe>
</MediaExtended>
