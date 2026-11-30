<script lang="ts">
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import Globe from "@lucide/svelte/icons/globe";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import type { HallOfFameEntry } from "#lib/server/hall-of-fame";

  type ShowcaseEntry = HallOfFameEntry & { content: string };

  let { data }: { data: { entry: ShowcaseEntry } } = $props();
  const entry = $derived(data.entry);
</script>

<svelte:head>
  <title>{entry.title} | LightCMS Hall of Fame</title>
  <meta name="description" content={entry.description} />
</svelte:head>

<article class="mx-auto max-w-4xl space-y-8 py-4 sm:py-8">
  <a
    href="/hall-of-fame"
    class="inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
  >
    <ArrowLeft size={16} aria-hidden="true" />
    All projects
  </a>

  <header class="space-y-5 border-b border-border/70 pb-7">
      <div class="space-y-3">
      <h1 class="text-3xl font-black tracking-tight text-foreground sm:text-4xl lg:text-5xl">
        {entry.title}
      </h1>
      <p class="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
        {entry.description}
      </p>
    </div>

    {#if entry.website}
      <a
        href={entry.website}
        target="_blank"
        class="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Globe size={16} aria-hidden="true" />
        Visit website
        <ArrowUpRight size={15} aria-hidden="true" />
      </a>
    {/if}
  </header>

  <div class="showcase-content">
    {@html entry.content}
  </div>
</article>

<style>
  .showcase-content {
    color: var(--foreground);
    font-size: 1rem;
    line-height: 1.8;
    overflow-wrap: break-word;
  }

  .showcase-content :global(p) {
    margin: 1.25rem 0;
  }

  .showcase-content :global(a) {
    color: var(--primary);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .showcase-content :global(img) {
    display: block;
    width: 100%;
    max-height: 70vh;
    margin: 1.75rem 0;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    object-fit: cover;
  }

  .showcase-content :global(blockquote) {
    margin: 1.75rem 0;
    border-left: 3px solid var(--primary);
    padding: 0.75rem 1.25rem;
    color: var(--muted-foreground);
  }

  .showcase-content :global(ul),
  .showcase-content :global(ol) {
    margin: 1.25rem 0;
    padding-left: 1.5rem;
  }
</style>
