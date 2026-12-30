<script lang="ts">
import ArrowRight from "@lucide/svelte/icons/arrow-right";
import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
import Globe from "@lucide/svelte/icons/globe";
import Trophy from "@lucide/svelte/icons/trophy";
import { Button } from "bits-ui";
import type { HallOfFameEntry } from "#lib/server/hall-of-fame";

let { data }: { data: { entries: HallOfFameEntry[] } } = $props();

const entries = $derived(data.entries);
const entryCount = $derived(String(entries.length).padStart(2, "0"));
</script>

<div class="mx-auto max-w-6xl space-y-14 py-6 sm:space-y-20 sm:py-12">
  <section
    class="card preset-outlined-surface-200-800 bg-surface-100-900 relative isolate overflow-hidden rounded-3xl px-6 py-10 shadow-xs sm:px-10 sm:py-14 lg:px-14"
  >
    <div
      class="pointer-events-none absolute -right-16 -top-20 -z-10 size-72 rounded-full bg-primary-500/10 blur-3xl"
      aria-hidden="true"
    ></div>
    <div
      class="pointer-events-none absolute -bottom-24 left-1/3 -z-10 size-56 rounded-full bg-tertiary-500/15 blur-3xl"
      aria-hidden="true"
    ></div>

    <div class="grid items-end gap-10 lg:grid-cols-[1fr_auto]">
      <div class="max-w-3xl space-y-6">
        <div class="space-y-4">
          <h1
            class="text-4xl font-black tracking-tight text-surface-950-50 sm:text-5xl lg:text-6xl"
          >
            The Hall of Fame
          </h1>
          <p class="max-w-2xl text-base leading-relaxed text-surface-700-300 sm:text-lg">
            Real websites, built by the community. Take a look at what people are creating with
            LightCMS and find a little inspiration for your next project.
          </p>
        </div>

        <Button.Root
          href="https://github.com/light-cms/hall-of-fame"
          target="_blank"
          class="btn preset-filled-primary-500 min-h-11 gap-2 rounded-xl px-5 py-2.5 text-sm font-bold shadow-sm"
        >
          Add your project
          <ArrowUpRight size={16} aria-hidden="true" />
        </Button.Root>
      </div>

      <div
        class="flex items-center gap-4 self-start rounded-2xl border border-surface-200-800 bg-surface-50-950/70 p-4 sm:self-auto lg:min-w-48"
      >
        <span class="grid size-12 shrink-0 place-items-center rounded-xl preset-tonal-primary">
          <Trophy size={24} aria-hidden="true" />
        </span>
        <span class="flex flex-col">
          <span class="font-mono text-2xl font-bold tracking-tight text-surface-950-50">
            {entryCount}
          </span>
          <span class="text-xs font-medium text-surface-700-300">community projects</span>
        </span>
      </div>
    </div>
  </section>

  <section aria-labelledby="showcases-heading" class="space-y-7">
    <header
      class="flex flex-col gap-3 border-b border-surface-200-800 pb-5 sm:flex-row sm:items-end sm:justify-between"
    >
      <div class="space-y-1.5">
        <p
          class="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-600-400"
        >
          Community showcase
        </p>
        <h2
          id="showcases-heading"
          class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl"
        >
          Built with LightCMS
        </h2>
      </div>
      <p class="text-sm text-surface-700-300">
        {entries.length} {entries.length === 1 ? "project" : "projects"}
      </p>
    </header>

    {#if entries.length > 0}
      <div class="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {#each entries as entry, index (entry.slug)}
          <article
            class="card preset-outlined-surface-200-800 bg-surface-100-900 group flex h-full flex-col overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-1 hover:border-primary-500/30 hover:shadow-lg motion-reduce:transform-none motion-reduce:transition-none"
          >
            <Button.Root
              href={`/hall-of-fame/${entry.slug}`}
              class="relative block aspect-16/10 overflow-hidden border-b border-surface-200-800 bg-surface-200-800 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary-500"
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
                <div
                  class="grid size-full place-items-center bg-linear-to-br from-primary-500/10 via-surface-200-800 to-tertiary-500/20"
                >
                  <Globe
                    size={40}
                    strokeWidth={1.4}
                    class="text-primary-600-400"
                    aria-hidden="true"
                  />
                </div>
              {/if}
              <span
                class="badge preset-outlined-surface-200-800 bg-surface-50-950/90 absolute left-4 top-4 font-mono text-[10px] font-semibold tracking-wide text-surface-700-300 backdrop-blur"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
            </Button.Root>

            <div class="flex flex-1 flex-col p-5 sm:p-6">
              <div class="flex-1 space-y-3">
                <h3
                  class="text-lg font-bold leading-snug tracking-tight text-surface-950-50 transition-colors group-hover:text-primary-600-400"
                >
                  <Button.Root
                    href={`/hall-of-fame/${entry.slug}`}
                    class="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
                  >
                    {entry.title}
                  </Button.Root>
                </h3>
                <p class="line-clamp-3 text-sm leading-relaxed text-surface-700-300">
                  {entry.description}
                </p>
              </div>

              <div
                class="mt-6 flex items-center justify-between gap-3 border-t border-surface-200-800 pt-4"
              >
                <Button.Root
                  href={`/hall-of-fame/${entry.slug}`}
                  class="anchor inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold"
                >
                  View showcase
                  <ArrowRight
                    size={15}
                    class="transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Button.Root>
                {#if entry.website}
                  <Button.Root
                    href={entry.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit ${entry.title} website (opens in a new tab)`}
                    class="btn-icon btn-icon-sm preset-outlined-surface-200-800 shrink-0 text-surface-700-300 hover:preset-tonal hover:text-primary-600-400"
                  >
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Button.Root>
                {/if}
              </div>
            </div>
          </article>
        {/each}
      </div>
    {:else}
      <div
        class="card border border-dashed border-surface-300-700 bg-surface-100-900/50 flex flex-col items-center rounded-2xl px-6 py-16 text-center"
      >
        <span class="mb-4 grid size-12 place-items-center rounded-xl preset-tonal-primary">
          <Trophy size={22} aria-hidden="true" />
        </span>
        <h3 class="text-lg font-bold text-surface-950-50">The first showcase is on its way</h3>
        <Button.Root
          href="https://github.com/light-cms/hall-of-fame"
          target="_blank"
          rel="noopener noreferrer"
          class="btn preset-outlined-surface-200-800 bg-surface-50-950 mt-5 min-h-10 gap-2 text-sm font-semibold hover:preset-tonal"
        >
          Submit a project
          <ArrowUpRight size={15} aria-hidden="true" />
        </Button.Root>
      </div>
    {/if}
  </section>
</div>
