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

let setupPromptState = $state<"idle" | "copied" | "error">("idle");

async function copySetupPrompt(event: MouseEvent): Promise<void> {
	event.preventDefault();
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
  <section id="hero" class="space-y-10 sm:space-y-12" aria-labelledby="hero-title">
    <div class="mx-auto max-w-3xl space-y-6 text-center">
      <div class="space-y-4">
        <h1
          id="hero-title"
          class="text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.08] font-bold tracking-tight text-surface-950-50"
        >
          {m.hero_title()}
        </h1>
        <p class="mx-auto max-w-2xl text-base leading-relaxed text-surface-700-300 sm:text-lg">
          {m.hero_description()}
        </p>
      </div>

      <div class="flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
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
          onclick={copySetupPrompt}
        >
          {#if setupPromptState === "copied"}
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
        <p class="text-xs text-surface-700-300" role="status">
          Clipboard access is unavailable.
          <a href="/llms.txt" class="anchor inline-flex min-h-11 items-center font-semibold">
            Open llms.txt directly
          </a>
        </p>
      {/if}
    </div>

    <div class="space-y-6">
      <DemoPreview />

      <p class="text-center text-xs leading-relaxed text-surface-700-300 sm:text-sm">
        Open source. Plain Markdown and YAML or TOML frontmatter for Astro · Hugo · Zola · Jekyll ·
        Eleventy · SvelteKit · mdBook.
      </p>
    </div>
  </section>

  <!-- Feature Showcase Grid & Role-Based Breakdown -->
  <Hero />

  <!-- Workflow & Architecture Details -->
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
        How LightCMS commits plain Markdown with frontmatter to your repository
      </h2>
      <p class="mx-auto max-w-2xl text-sm leading-relaxed text-surface-700-300 sm:text-base">
        Most headless platforms copy your posts into a hosted database and require custom API sync
        scripts. LightCMS connects straight to your GitHub repository so your files, branches, and
        static site generator pipeline stay the single source of truth.
      </p>
    </div>

    <div class="grid grid-cols-1 gap-8 md:grid-cols-2">
      <article class="space-y-2.5">
        <h3 class="text-lg font-semibold tracking-tight text-surface-950-50">
          Edit plain Markdown with frontmatter inside the editor
        </h3>
        <p class="text-sm leading-relaxed text-surface-700-300">
          Connect a repository through the LightCMS GitHub App and pick the branch and folder where
          your site stores posts or documentation. LightCMS reads each file's YAML or TOML
          frontmatter schema and renders structured inputs for titles, dates, tags, descriptions,
          and draft flags above a distraction-free rich text editor. Whenever you want to check the
          underlying file, switch to raw Markdown source view inside the editor, inspect the
          frontmatter block, or adjust fields without leaving your browser.
        </p>
      </article>

      <article class="space-y-2.5">
        <h3 class="text-lg font-semibold tracking-tight text-surface-950-50">
          Built for static site generators and Git-based reviews
        </h3>
        <p class="text-sm leading-relaxed text-surface-700-300">
          When you hit save, LightCMS commits plain Markdown directly to your repository branch
          alongside WebP images converted automatically under
          <span class="font-mono text-xs text-surface-950-50">/static/images</span>. Hugo, Astro,
          Zola, Jekyll, Eleventy, SvelteKit, mdBook, and Zine sites rebuild through your existing
          CI/CD workflow and serve pre-rendered HTML from your CDN. Teams can draft on isolated
          branches, open pull requests for editorial review, and revert any revision through
          standard Git history.
        </p>
      </article>

      <article class="space-y-2.5">
        <h3 class="text-lg font-semibold tracking-tight text-surface-950-50">
          Connect an OpenAI-compatible model or voice workflow
        </h3>
        <p class="text-sm leading-relaxed text-surface-700-300">
          Writers get in-browser grammar and spelling checks powered by Harper with no external text
          tracking. When you want drafting help, connect an OpenAI-compatible endpoint inside the
          editor to generate sections, tighten paragraphs, or map template frontmatter to your
          repository layout. You can also dictate posts using Wit.ai, Deepgram, AssemblyAI, or an
          OpenAI Whisper-compatible speech-to-text endpoint, or connect AI assistants via
          OAuth-protected MCP and WebMCP tools.
        </p>
      </article>

      <article class="space-y-2.5">
        <h3 class="text-lg font-semibold tracking-tight text-surface-950-50">
          Run the hosted workspace or follow the self-hosting guide
        </h3>
        <p class="text-sm leading-relaxed text-surface-700-300">
          Test frontmatter and Markdown editing immediately in the browser demo, sign in with GitHub
          or passkeys on the hosted workspace, or deploy your own SvelteKit server by following the
          <a href="https://blogs.lightcms.me/guides/self-hosting-lightcms" class="anchor font-semibold">
            self-hosting guide
          </a>. Your own instance needs only Bun, a PostgreSQL database for sessions and GitHub App
          installations, and your chosen GitHub OAuth credentials, with optional SMTP magic links
          and OpenAI-compatible endpoints.
        </p>
      </article>
    </div>
  </section>

  <!-- Frequently Asked Questions -->
  <LandingFaq />

  <!-- Centered Closing CTA -->
  <section aria-labelledby="closing-cta-title" class="mx-auto max-w-2xl space-y-6 py-4 text-center">
    <div class="space-y-3">
      <h2
        id="closing-cta-title"
        class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl lg:text-4xl"
      >
        Your repository already holds your content. Give your team a calm editor for it.
      </h2>
      <p class="text-sm leading-relaxed text-surface-700-300 sm:text-base">
        Edit frontmatter, Markdown, and sample posts locally in your browser without touching a
        repository, or follow the self hosting guide to run your own instance.
      </p>
    </div>

    <div class="flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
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
