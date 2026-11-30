<script lang="ts">
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import Globe from "@lucide/svelte/icons/globe";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Trophy from "@lucide/svelte/icons/trophy";
  import type { HallOfFameEntry } from "#lib/server/hall-of-fame";

  let { data }: { data: { entries: HallOfFameEntry[] } } = $props();

  const entries = $derived(data.entries);
  const entryCount = $derived(String(entries.length).padStart(2, "0"));
</script>

<svelte:head>
  <title>Hall of Fame | LightCMS</title>
  <meta
    name="description"
    content="A collection of websites and projects made with LightCMS. Get inspired by what the community is building."
  />
</svelte:head>

<div class="mx-auto max-w-6xl space-y-14 py-6 sm:space-y-20 sm:py-12">
  <section class="relative isolate overflow-hidden rounded-3xl border border-border bg-card px-6 py-10 shadow-xs sm:px-10 sm:py-14 lg:px-14">
    <div class="pointer-events-none absolute -right-16 -top-20 -z-10 size-72 rounded-full bg-primary/10 blur-3xl" aria-hidden="true"></div>
    <div class="pointer-events-none absolute -bottom-24 left-1/3 -z-10 size-56 rounded-full bg-accent/50 blur-3xl" aria-hidden="true"></div>

    <div class="grid items-end gap-10 lg:grid-cols-[1fr_auto]">
      <div class="max-w-3xl space-y-6">
    

        <div class="space-y-4">
          <h1 class="text-4xl font-black tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            The Hall of Fame
          </h1>
          <p class="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Real websites, built by the community. Take a look at what people are creating with LightCMS—and find a little inspiration for your next project.
          </p>
        </div>

        <a
          href="https://github.com/light-cms/hall-of-fame"
          target="_blank"
          class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Add your project
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>

      <div class="flex items-center gap-4 self-start rounded-2xl border border-border/80 bg-background/70 p-4 sm:self-auto lg:min-w-48">
        <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Trophy size={24} aria-hidden="true" />
        </span>
        <span class="flex flex-col">
          <span class="font-mono text-2xl font-bold tracking-tight text-foreground">{entryCount}</span>
          <span class="text-xs font-medium text-muted-foreground">community projects</span>
        </span>
      </div>
    </div>
  </section>

  <section aria-labelledby="showcases-heading" class="space-y-7">
    <header class="flex flex-col gap-3 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1.5">
        <p class="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Community showcase</p>
        <h2 id="showcases-heading" class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Built with LightCMS
        </h2>
      </div>
      <p class="text-sm text-muted-foreground">{entries.length} {entries.length === 1 ? "project" : "projects"}</p>
    </header>

    {#if entries.length > 0}
      <div class="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {#each entries as entry, index (entry.slug)}
          <article class="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg motion-reduce:transform-none motion-reduce:transition-none">
            <a
              href={`/hall-of-fame/${entry.slug}`}
              class="relative block aspect-16/10 overflow-hidden border-b border-border bg-muted focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-ring"
              aria-label={`View ${entry.title} showcase`}
            >
              {#if entry.image}
                <img
                  src={entry.image}
                  alt={entry.imageAlt}
                  loading={index === 0 ? "eager" : "lazy"}
                  class="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none"
                />
              {:else}
                <div class="grid size-full place-items-center bg-linear-to-br from-primary/10 via-muted to-accent/30">
                  <Globe size={40} strokeWidth={1.4} class="text-primary/70" aria-hidden="true" />
                </div>
              {/if}
              <span class="absolute left-4 top-4 rounded-full border border-border/70 bg-background/90 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wide text-muted-foreground backdrop-blur">
                {String(index + 1).padStart(2, "0")}
              </span>
            </a>

            <div class="flex flex-1 flex-col p-5 sm:p-6">
              <div class="flex-1 space-y-3">
                <h3 class="text-lg font-bold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
                  <a href={`/hall-of-fame/${entry.slug}`} class="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    {entry.title}
                  </a>
                </h3>
                <p class="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {entry.description}
                </p>
              </div>

              <div class="mt-6 flex items-center justify-between gap-3 border-t border-border/70 pt-4">
                <a
                  href={`/hall-of-fame/${entry.slug}`}
                  class="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  View showcase
                  <ArrowRight size={15} class="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </a>
                {#if entry.website}
                  <a
                    href={entry.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit ${entry.title} website (opens in a new tab)`}
                    class="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                {/if}
              </div>
            </div>
          </article>
        {/each}
      </div>
    {:else}
      <div class="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
        <span class="mb-4 grid size-12 place-items-center rounded-xl bg-primary/10 text-primary">
          <Trophy size={22} aria-hidden="true" />
        </span>
        <h3 class="text-lg font-bold text-foreground">The first showcase is on its way</h3>
        <p class="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Have a site made with LightCMS? Add it to the collection and inspire the next builder.
        </p>
        <a
          href="https://github.com/light-cms/hall-of-fame"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Submit a project
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
    {/if}
  </section>
</div>
