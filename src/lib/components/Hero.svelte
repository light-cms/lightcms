<script lang="ts">
import ExternalLink from "@lucide/svelte/icons/external-link";
import FileCode from "@lucide/svelte/icons/file-code";
import GitBranch from "@lucide/svelte/icons/git-branch";
import Mic from "@lucide/svelte/icons/mic";
import { localizeHref } from "#lib/i18n";
import * as m from "#lib/i18n/messages";

const starterTemplates = [
	{
		name: "Hugo",
		structure: "archetypes/default.md (YAML or TOML)",
	},
	{
		name: "Astro",
		structure: "src/content/config.ts (Zod schema)",
	},
	{
		name: "Zola",
		structure: "content/posts/ (TOML frontmatter)",
	},
] as const;
</script>

<section id="features" class="space-y-12 border-t border-border pt-10 sm:space-y-14 sm:pt-14">
  <!-- Block 1: Flagship Git + Markdown workflow -->
  <div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12">
    <div class="min-w-0 space-y-4">
      <h2 class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
        {m.features_headline()}
      </h2>
      <h3 class="text-lg font-semibold text-foreground sm:text-xl">
        {m.feature_git_title()}
      </h3>
      <p class="text-sm leading-relaxed text-muted-foreground sm:text-base">
        {m.feature_git_desc()}
      </p>
      <ul class="space-y-2 border-t border-border pt-4 text-sm text-foreground">
        <li>Stores posts as plain Markdown files alongside your site source</li>
        <li>Writes structured YAML or TOML frontmatter for your generator</li>
        <li>Reviews drafts through Git branches and pull requests</li>
      </ul>
    </div>

    <div class="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 font-mono text-xs text-foreground">
        <span class="flex min-w-0 items-center gap-2 font-semibold">
          <GitBranch size={14} class="shrink-0 text-primary" aria-hidden="true" />
          <span class="truncate">content/posts/hello-from-lightcms.md</span>
        </span>
        <span class="text-muted-foreground">main branch</span>
      </div>

      <pre
        class="mt-3 overflow-x-auto rounded-lg border border-border bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground"
      >---
title: "Hello from LightCMS"
author: "Engineering Team"
draft: false
tags:
  - markdown
  - static-sites
---

Write in the rich-text editor or switch to raw Markdown.
Publishing commits this file directly to your repository.</pre>
    </div>
  </div>

  <!-- Block 2: Authoring & template tools (1 col -> 2 col tablet -> 3 col desktop) -->
  <div class="space-y-5">
    <h2 class="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
      Authoring tools inside the workspace
    </h2>

    <div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      <!-- Voice dictation & Harper -->
      <article class="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div class="space-y-3">
          <div class="flex items-center gap-2.5 text-foreground">
            <Mic size={18} class="shrink-0 text-primary" aria-hidden="true" />
            <h3 class="text-lg font-bold tracking-tight">
              {m.feature_content_creation_title()}
            </h3>
          </div>
          <p class="text-sm leading-relaxed text-muted-foreground">
            {m.feature_content_creation_desc()}
          </p>
        </div>

        <dl class="space-y-2 border-t border-border pt-4 text-xs">
          <div class="flex items-start justify-between gap-2">
            <dt class="shrink-0 text-muted-foreground">Speech providers</dt>
            <dd class="text-right font-mono font-medium text-foreground">
              Wit.ai, Deepgram, AssemblyAI, OpenAI-compatible
            </dd>
          </div>
          <div class="flex items-center justify-between gap-2">
            <dt class="text-muted-foreground">Proofreading</dt>
            <dd class="font-mono font-medium text-foreground">Harper (in-browser)</dd>
          </div>
        </dl>
      </article>

      <!-- SSG Starters -->
      <article class="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div class="space-y-3">
          <div class="flex items-center gap-2.5 text-foreground">
            <FileCode size={18} class="shrink-0 text-primary" aria-hidden="true" />
            <h3 class="text-lg font-bold tracking-tight">
              {m.feature_templates_title()}
            </h3>
          </div>
          <p class="text-sm leading-relaxed text-muted-foreground">
            {m.feature_templates_desc()}
          </p>
          <ul class="space-y-1.5 pt-1 text-xs">
            {#each starterTemplates as starter (starter.name)}
              <li class="flex flex-wrap items-baseline justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5">
                <span class="font-semibold text-foreground">{starter.name}</span>
                <span class="font-mono text-muted-foreground">{starter.structure}</span>
              </li>
            {/each}
          </ul>
        </div>

        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-3 text-xs font-semibold">
          <a
            href="https://github.com/light-cms"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-11 items-center gap-1.5 text-primary underline-offset-4 hover:underline"
          >
            <span>{m.feature_templates_learn_more()}</span>
            <ExternalLink size={13} aria-hidden="true" />
          </a>
          <a
            href="https://app.youform.com/forms/smwrhikc"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {m.feature_templates_ask_question()}
          </a>
        </div>
      </article>

      <!-- Writing copilot -->
      <article class="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 sm:p-6 md:col-span-2 lg:col-span-1">
        <div class="space-y-3">
          <h3 class="text-lg font-bold tracking-tight text-foreground">
            {m.feature_copilot_title()}
          </h3>
          <p class="text-sm leading-relaxed text-muted-foreground">
            {m.feature_copilot_desc()}
          </p>
        </div>

        <div class="rounded-lg border border-border bg-background p-3 text-xs">
          <p class="font-mono text-muted-foreground">OpenAI-compatible endpoint</p>
          <p class="mt-1.5 leading-relaxed text-foreground">
            Streams draft continuations and template frontmatter adjustments directly inside the editor when configured.
          </p>
        </div>
      </article>
    </div>
  </div>

  <!-- Block 3: Eco-friendly static delivery band -->
  <div class="rounded-xl border border-border bg-muted/40 p-6 sm:p-8">
    <div class="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
      <div class="max-w-2xl space-y-2">
        <h3 class="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {m.feature_eco_title()}
        </h3>
        <p class="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {m.feature_eco_desc()}
        </p>
      </div>

      <div class="flex shrink-0 flex-wrap items-center gap-3">
        <a
          href={localizeHref("/docs/building-a-greener-web")}
          class="inline-flex min-h-11 items-center rounded-lg border border-input bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          {m.feature_eco_cta()}
        </a>
        <a
          href={localizeHref("/docs/why-lightcms")}
          class="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Why LightCMS
        </a>
      </div>
    </div>
  </div>
</section>
