<script lang="ts">
import ArrowLeft from "@lucide/svelte/icons/arrow-left";
import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
import Globe from "@lucide/svelte/icons/globe";
import type { HallOfFameEntry } from "#lib/server/hall-of-fame";
import { Button } from "bits-ui";

type ShowcaseEntry = HallOfFameEntry & { content: string };

let { data }: { data: { entry: ShowcaseEntry } } = $props();
const entry = $derived(data.entry);
</script>

<svelte:head>
  <title>{entry.title} | LightCMS Hall of Fame</title>
  <meta name="description" content={entry.description} />
</svelte:head>

<article class="mx-auto max-w-4xl space-y-8 py-4 sm:py-8">
  <Button.Root
    href="/hall-of-fame"
    class="btn btn-sm min-h-10 gap-2 px-0 text-sm font-semibold text-surface-700-300 hover:text-surface-950-50"
  >
    <ArrowLeft size={16} aria-hidden="true" />
    All projects
  </Button.Root>

  <header class="space-y-5 border-b border-surface-200-800 pb-7">
      <div class="space-y-3">
      <h1 class="text-3xl font-black tracking-tight text-surface-950-50 sm:text-4xl lg:text-5xl">
        {entry.title}
      </h1>
      <p class="max-w-2xl text-base leading-relaxed text-surface-700-300 sm:text-lg">
        {entry.description}
      </p>
    </div>

    {#if entry.website}
      <Button.Root
        href={entry.website}
        target="_blank"
        class="btn btn-sm preset-outlined-surface-200-800 bg-surface-100-900 min-h-10 gap-2 px-4 py-2 text-sm font-semibold hover:preset-tonal"
      >
        <Globe size={16} aria-hidden="true" />
        Visit website
        <ArrowUpRight size={15} aria-hidden="true" />
      </Button.Root>
    {/if}
  </header>

  <div class="showcase-content">
    {@html entry.content}
  </div>
</article>

<style>
  .showcase-content {
    color: var(--color-surface-950-50);
    font-size: 1rem;
    line-height: 1.8;
    overflow-wrap: break-word;
  }

  .showcase-content :global(p) {
    margin: 1.25rem 0;
  }

  .showcase-content :global(a) {
    color: var(--color-primary-600-400);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .showcase-content :global(img) {
    display: block;
    width: 100%;
    max-height: 70vh;
    margin: 1.75rem 0;
    border: 1px solid var(--color-surface-200-800);
    border-radius: var(--radius-container);
    object-fit: cover;
  }

  .showcase-content :global(blockquote) {
    margin: 1.75rem 0;
    border-left: 3px solid var(--color-primary-500);
    padding: 0.75rem 1.25rem;
    color: var(--color-surface-700-300);
  }

  .showcase-content :global(ul),
  .showcase-content :global(ol) {
    margin: 1.25rem 0;
    padding-left: 1.5rem;
  }
</style>
