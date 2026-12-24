<script lang="ts">
  import { DotLottieSvelte } from "@lottiefiles/dotlottie-svelte";
  import { onMount } from "svelte";

  interface Props {
    src: string;
    sizeClass?: string;
    loop?: boolean;
    autoplay?: boolean;
    playOnHover?: boolean;
  }

  let {
    src,
    sizeClass = "size-12",
    loop = true,
    autoplay = true,
    playOnHover = false,
  }: Props = $props();

  let mounted = $state(false);
  let reduceMotion = $state(false);

  onMount(() => {
    mounted = true;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduceMotion = mediaQuery.matches;

    const handleChange = (event: MediaQueryListEvent) => {
      reduceMotion = event.matches;
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  });

  const shouldPlayOnHover = $derived(playOnHover && !reduceMotion);
  const shouldAutoplay = $derived(autoplay && !reduceMotion && !shouldPlayOnHover);
  const shouldLoop = $derived(loop && !reduceMotion);
</script>

<div class="shrink-0 overflow-hidden {sizeClass}" aria-hidden="true">
  {#if mounted}
    <DotLottieSvelte
      {src}
      autoplay={shouldAutoplay}
      loop={shouldLoop}
      playOnHover={shouldPlayOnHover}
    />
  {/if}
</div>
