<script lang="ts">
import HarperPopover from "./HarperPopover.svelte";
import { onMount } from "svelte";
import { primeHarper } from "./harper-client.ts";

onMount(() => {
	primeHarper();
});
</script>

<HarperPopover />
