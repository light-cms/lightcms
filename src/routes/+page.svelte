<script lang="ts">
import ArrowRight from "@lucide/svelte/icons/arrow-right";
import Check from "@lucide/svelte/icons/check";
import { Button } from "bits-ui";
import DemoPreview from "#lib/components/DemoPreview.svelte";
import Hero from "#lib/components/Hero.svelte";
import LandingFaq from "#lib/components/LandingFaq.svelte";
import Supademo from "#lib/components/Supademo.svelte";
import { localizeHref } from "#lib/i18n";
import * as m from "#lib/i18n/messages";

let setupPromptState = $state<"idle" | "copying" | "copied" | "error">("idle");

async function copySetupPrompt(event: MouseEvent): Promise<void> {
	event.preventDefault();
	setupPromptState = "copying";
	try {
		const response = await fetch("/llms.txt");
		if (!response.ok) {
			setupPromptState = "error";
			return;
		}
		await navigator.clipboard.writeText(await response.text());
		setupPromptState = "copied";
		setTimeout(() => {
			setupPromptState = "idle";
		}, 2200);
	} catch {
		setupPromptState = "error";
	}
}
</script>

<div class="space-y-20 py-6 sm:space-y-28 sm:py-10 lg:py-14">
  <section
    id="hero"
    class="space-y-10 sm:space-y-12"
    aria-labelledby="hero-title"
  >
    <div class="mx-auto max-w-3xl space-y-6 text-center">
      <div class="space-y-4">
        <h1
          id="hero-title"
          class="text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.08] font-bold tracking-tight text-surface-950-50"
        >
          {m.hero_title()}
        </h1>
        <p
          class="mx-auto max-w-2xl text-base leading-relaxed text-surface-700-300 sm:text-lg"
        >
          {m.hero_description()}
        </p>
      </div>

      <div
        class="flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap"
      >
        <Button.Root
          class="btn preset-filled-primary-500 min-h-11 w-full gap-2 px-5 py-2.5 text-sm font-semibold sm:w-auto"
          href="/demo"
        >
          <span>{m.hero_cta_demo()}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Button.Root>
        <Button.Root
          type="button"
          class="btn preset-outlined-surface-200-800 bg-surface-100-900 min-h-11 w-full gap-1.5 px-5 py-2.5 text-sm font-semibold hover:preset-tonal sm:w-auto"
          aria-label="Copy AI setup prompt"
          disabled={setupPromptState === "copying"}
          onclick={copySetupPrompt}
        >
          {#if setupPromptState === "copying"}
            <span>Copying…</span>
          {:else if setupPromptState === "copied"}
            <Check size={15} aria-hidden="true" />
            <span>Copied setup prompt</span>
          {:else}
            <span>Copy AI setup prompt</span>
          {/if}
        </Button.Root>
        <Button.Root
          class="btn preset-outlined-surface-200-800 bg-surface-100-900 min-h-11 w-full px-5 py-2.5 text-sm font-semibold hover:preset-tonal sm:w-auto"
          href={localizeHref("/docs")}
        >
          {m.hero_cta_docs()}
        </Button.Root>
        <Supademo />
      </div>

      {#if setupPromptState === "error"}
        <p class="text-xs text-surface-700-300" role="status" aria-live="polite">
          Clipboard access is unavailable.
          <a
            href="/llms.txt"
            class="anchor inline-flex min-h-11 items-center font-semibold"
          >
            Instructions for AI agents.
          </a>
        </p>
      {/if}
    </div>

    <div class="space-y-6">
      <DemoPreview />

      <p
        class="text-center text-xs leading-relaxed text-surface-700-300 sm:text-sm"
      >
        Open source, git based cms for static site generators.
      </p>
    </div>
  </section>

  <Hero />

  <section
    id="workflow"
    class="mx-auto max-w-4xl space-y-10"
    aria-labelledby="workflow-section-title"
  >
    <div class="space-y-3 text-center">
      <h2
        id="workflow-section-title"
        class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl lg:text-4xl"
      >
        Markdown with frontmatter schema version controlled with git.
      </h2>
      <p
        class="mx-auto max-w-2xl text-sm leading-relaxed text-surface-700-300 sm:text-base"
      >
        In place of content stored in a database, LightCMS manages content version controlled directly
        in your git repository. Your site building pipeline rebuilds the site,
        and content reviews, pull requests happen through the battle tested git based workflow.
      </p>
    </div>

  </section>

  <div class="flex justify-center py-6">
    <img src="/output.gif" alt="Demo" class="max-w-full rounded-lg" />
  </div>

  <div class="flex justify-center py-6">
    <iframe
      width="560"
      height="315"
      src="https://www.youtube.com/embed/_AdABLuqEgs"
      title="YouTube video player"
      frameborder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen
      class="rounded-lg"
    ></iframe>
  </div>

  <LandingFaq />

  <section
    aria-labelledby="closing-cta-title"
    class="mx-auto max-w-2xl space-y-6 py-4 text-center"
  >
    <div class="space-y-3">
      <h2
        id="closing-cta-title"
        class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl lg:text-4xl"
      >
        Keep your content in Git, without asking everyone to use a terminal.
      </h2>
      <p class="text-sm leading-relaxed text-surface-700-300 sm:text-base">
        Try the browser demo on sample posts without connecting a repository, or
        follow the self hosting guide to run your own instance.
      </p>
    </div>

    <div
      class="flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap"
    >
      <a
        class="btn preset-filled-primary-500 min-h-11 w-full px-5 py-2.5 text-sm font-semibold sm:w-auto"
        href="/demo"
      >
        {m.hero_cta_demo()}
      </a>
      <a
        class="btn preset-outlined-surface-200-800 bg-surface-100-900 min-h-11 w-full px-5 py-2.5 text-sm font-semibold hover:preset-tonal sm:w-auto"
        href="https://blogs.lightcms.me/guides/self-hosting-lightcms"
      >
        Self hosting guide
      </a>
    </div>
  </section>
</div>
