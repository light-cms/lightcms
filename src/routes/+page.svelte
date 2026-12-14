<script lang="ts">
import ArrowRight from "@lucide/svelte/icons/arrow-right";
import DemoPreview from "#lib/components/DemoPreview.svelte";
import Hero from "#lib/components/Hero.svelte";
import Supademo from "#lib/components/Supademo.svelte";
import { localizeHref } from "#lib/i18n";
import * as m from "#lib/i18n/messages";
</script>

<div class="space-y-12 py-2 sm:space-y-16 sm:py-4 lg:space-y-20 lg:py-6">
  <section
    id="hero"
    class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-12"
  >
    <div class="min-w-0 max-w-2xl space-y-6">
      <div class="space-y-4">
        <h1
          class="text-[clamp(2rem,4vw,3.5rem)] leading-[1.08] font-extrabold tracking-tight text-foreground"
        >
          {m.hero_title()}
        </h1>
        <p class="text-base leading-relaxed text-muted-foreground sm:text-lg">
          {m.hero_description()}
        </p>
      </div>

      <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <a
          class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 active:opacity-80 sm:w-auto"
          href="/demo"
        >
          <span>{m.hero_cta_demo()}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </a>
        <a
          class="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-input bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:w-auto"
          href={localizeHref("/docs/getting-started-with-lightcms")}
        >
          {m.hero_cta_docs()}
        </a>
        <Supademo />
      </div>

      <p class="text-xs leading-relaxed text-muted-foreground sm:text-sm">
        Open source. Works with Hugo, Astro, Zola, Jekyll, Eleventy, and SvelteKit repositories.
      </p>
    </div>

    <div class="min-w-0">
      <DemoPreview />
    </div>
  </section>

  <Hero />

  <section
    aria-labelledby="closing-cta-title"
    class="rounded-xl border border-border bg-card p-6 sm:p-10"
  >
    <div class="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
      <div class="max-w-xl space-y-2">
        <h2
          id="closing-cta-title"
          class="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
        >
          Test the full editor with no account required
        </h2>
        <p class="text-sm leading-relaxed text-muted-foreground">
          Edit frontmatter, Markdown, and sample posts locally in your browser without touching a repository, or follow the self-hosting guide to run your own instance.
        </p>
      </div>

      <div class="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
        <a
          class="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 active:opacity-80"
          href="/demo"
        >
          {m.hero_cta_demo()}
        </a>
        <a
          class="inline-flex min-h-11 items-center justify-center rounded-lg border border-input bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          href={localizeHref("/docs/self-hosting-lightcms")}
        >
          Self-hosting guide
        </a>
      </div>
    </div>
  </section>
</div>
