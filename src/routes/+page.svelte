<script lang="ts">
import ArrowRight from "@lucide/svelte/icons/arrow-right";
import BookOpen from "@lucide/svelte/icons/book-open";
import Sparkles from "@lucide/svelte/icons/sparkles";
import DemoPreview from "#lib/components/DemoPreview.svelte";
import Hero from "#lib/components/Hero.svelte";
import Supademo from "#lib/components/Supademo.svelte";
import { localizeHref } from "#lib/i18n";
import * as m from "#lib/i18n/messages";

</script>

<div class="space-y-10 py-2 sm:space-y-14 sm:py-4 lg:space-y-16 lg:py-8">
  <section
    id="hero"
    class="grid grid-cols-1 items-center gap-8 lg:min-h-[calc(100dvh-14rem)] lg:grid-cols-[1.05fr_0.95fr] lg:gap-12"
  >
    <div class="min-w-0 max-w-2xl space-y-6 sm:space-y-8">
      <div
        class="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3.5 py-1 text-xs font-semibold text-foreground shadow-2xs"
      >
        <Sparkles size={13} class="text-primary" aria-hidden="true" />
        <span>{m.hero_badge()}</span>
      </div>

      <div class="space-y-3 sm:space-y-4">
        <h1
          class="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl"
        >
          {m.hero_title()}
        </h1>
        <p class="text-base leading-relaxed text-muted-foreground sm:text-lg">
          {m.hero_description()}
        </p>
      </div>

      <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <a
          class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold preset-filled-primary-500 shadow-md transition-all duration-200 hover:scale-[1.02] hover:shadow-lg active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 sm:w-auto"
          href="/demo"
        >
          <span>{m.hero_cta_demo()}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </a>
        <a
          class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-xs transition-all duration-200 hover:bg-accent hover:text-accent-foreground active:scale-[0.98] sm:w-auto"
          href={localizeHref("/docs/getting-started-with-lightcms")}
        >
          <BookOpen size={16} aria-hidden="true" />
          <span>{m.hero_cta_docs()}</span>
        </a>
        <Supademo />
      </div>
    </div>
    <div class="relative min-w-0 lg:block">
      <DemoPreview />
    </div>
  </section>
  <Hero />
  <section class="border-t border-border pt-8 pb-4 text-center sm:pt-12 sm:pb-6">
    <div class="mx-auto max-w-2xl space-y-4">
      <div>
        <a
          class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold preset-filled-primary-500 shadow-md transition-all duration-200 hover:scale-[1.02] hover:shadow-lg active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 sm:w-auto"
          href="/demo"
        >
          <span>{m.hero_cta_demo()}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>

    </div>
  </section>
</div>
