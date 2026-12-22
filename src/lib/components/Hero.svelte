<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import Code from "@lucide/svelte/icons/code";
import ExternalLink from "@lucide/svelte/icons/external-link";
import FileCode from "@lucide/svelte/icons/file-code";
import GitBranch from "@lucide/svelte/icons/git-branch";
import Globe from "@lucide/svelte/icons/globe";
import ImageIcon from "@lucide/svelte/icons/image";
import KeyRound from "@lucide/svelte/icons/key-round";
import Leaf from "@lucide/svelte/icons/leaf";
import Mail from "@lucide/svelte/icons/mail";
import Mic from "@lucide/svelte/icons/mic";
import ShieldCheck from "@lucide/svelte/icons/shield-check";
import Sparkles from "@lucide/svelte/icons/sparkles";
import Terminal from "@lucide/svelte/icons/terminal";
import { localizeHref } from "#lib/i18n";
import * as m from "#lib/i18n/messages";
import { SITE } from "#lib/seo";
import LottieIcon from "./LottieIcon.svelte";

const supportedStacks = [
	{ name: "Hugo", meta: "YAML / TOML" },
	{ name: "Astro", meta: "Content Collections" },
	{ name: "Zola", meta: "TOML" },
	{ name: "Jekyll", meta: "_posts/*.md" },
	{ name: "Eleventy", meta: "Frontmatter" },
	{ name: "SvelteKit", meta: "MDsveX" },
	{ name: "mdBook", meta: "SUMMARY.md" },
	{ name: "Zine", meta: "Zig SSG" },
] as const;

const sampleLanguages = [
	{ code: "EN", label: "English" },
	{ code: "ES", label: "Español" },
	{ code: "AR", label: "العربية (RTL)" },
	{ code: "JA", label: "日本語" },
] as const;

const mcpTools = [
	"list_collection_entries",
	"update_collection_entry",
	"save_editor_entry",
] as const;

const selfHostChecklist = [
	{ label: "GitHub App Contents", value: "Read & Write" },
	{ label: "Authentication", value: "GitHub, Passkeys, Magic Link" },
	{ label: "Storage", value: "PostgreSQL (sessions only)" },
	{ label: "Themes", value: "24 Skeleton presets" },
] as const;
</script>

<div class="space-y-20 sm:space-y-28">
  <!-- Section 1: Feature Showcase Grid -->
  <section id="features" class="space-y-10 sm:space-y-12" aria-labelledby="features-section-title">
    <div class="mx-auto max-w-2xl space-y-3 text-center">
      <h2
        id="features-section-title"
        class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl"
      >
        {m.features_headline()}
      </h2>
      <p class="text-sm leading-relaxed text-muted-foreground sm:text-base">
        Writers get structured forms, rich text, and voice dictation. Your repository keeps plain Markdown, branches, and complete Git history.
      </p>
    </div>

    <div class="space-y-4 sm:space-y-5">
      <!-- Top Row: 2 Flagship Wide Cards -->
      <div class="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        <!-- Card 1: Rich Editor + Source Toggle -->
        <article
          class="flex min-w-0 flex-col justify-between gap-6 rounded-2xl border border-border bg-card p-6 sm:p-7"
        >
          <div class="space-y-2">
            <h3 class="text-lg font-semibold tracking-tight text-foreground">
              An editor built around your content.
            </h3>
            <p class="text-sm leading-relaxed text-muted-foreground">
              Structured frontmatter fields, a TipTap rich-text workspace, and instant raw Markdown switching. Every save writes clean files straight to Git.
            </p>
          </div>

          <div class="rounded-xl border border-border bg-background p-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span class="rounded border border-border bg-muted/50 px-2 py-1 text-foreground">
                  Paragraph
                </span>
                <span class="px-1.5 font-bold text-foreground">B</span>
                <span class="px-1.5 italic">I</span>
                <span class="px-1.5 font-mono">&lt;/&gt;</span>
              </div>
              <div class="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-[11px] font-medium">
                <span class="rounded bg-card px-2 py-0.5 text-foreground shadow-2xs">Editor</span>
                <span class="px-2 py-0.5 text-muted-foreground">Source</span>
              </div>
            </div>
            <div class="mt-3 space-y-2">
              <p class="text-sm font-semibold text-foreground">
                Good writing starts with plain files.
              </p>
              <p class="text-xs leading-relaxed text-muted-foreground">
                Edit titles, tags, dates, and body prose together without touching terminal commands or YAML syntax by hand.
              </p>
            </div>
          </div>
        </article>

        <!-- Card 2: Voice Dictation & Harper Proofreading -->
        <article
          class="flex min-w-0 flex-col justify-between gap-6 rounded-2xl border border-border bg-card p-6 sm:p-7"
        >
          <div class="flex items-start justify-between gap-4">
            <div class="space-y-2">
              <h3 class="text-lg font-semibold tracking-tight text-foreground">
                {m.feature_content_creation_title()}. Proofread locally.
              </h3>
              <p class="text-sm leading-relaxed text-muted-foreground">
                {m.feature_content_creation_desc()}
              </p>
            </div>
            <div class="rounded-xl border border-border bg-background p-2">
              <LottieIcon src="/speak.lottie" sizeClass="size-11" />
            </div>
          </div>

          <div class="space-y-3 rounded-xl border border-border bg-background p-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <span class="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                <Mic size={14} class="text-primary" aria-hidden="true" />
                <span>Dictation widget</span>
              </span>
              <span class="font-mono text-[11px] text-muted-foreground">
                Wit.ai · Deepgram · AssemblyAI · Whisper
              </span>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/35 px-3 py-2 text-xs">
              <span class="text-muted-foreground">Harper grammar check</span>
              <span class="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-primary">
                <Check size={12} aria-hidden="true" />
                <span>In-browser</span>
              </span>
            </div>
          </div>
        </article>
      </div>

      <!-- Middle Row 1: 3 Cards -->
      <div class="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
        <!-- Card 3: WebP Image Optimization -->
        <article
          class="flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6"
        >
          <div class="space-y-2">
            <h3 class="text-base font-semibold tracking-tight text-foreground">
              Automatic WebP media pipeline
            </h3>
            <p class="text-sm leading-relaxed text-muted-foreground">
              Upload JPG or PNG assets inside the editor. LightCMS converts them to WebP and commits them to <span class="font-mono text-xs text-foreground">/static/images</span>.
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div class="rounded-lg border border-border bg-background p-2.5">
              <div class="flex h-14 items-center justify-center rounded border border-border bg-muted/40">
                <ImageIcon size={18} class="text-muted-foreground" aria-hidden="true" />
              </div>
              <p class="mt-2 truncate font-mono text-[11px] text-foreground">cover.webp</p>
              <p class="font-mono text-[10px] text-muted-foreground">Optimized</p>
            </div>
            <div class="rounded-lg border border-border bg-background p-2.5">
              <div class="flex h-14 items-center justify-center rounded border border-border bg-muted/40">
                <ImageIcon size={18} class="text-muted-foreground" aria-hidden="true" />
              </div>
              <p class="mt-2 truncate font-mono text-[11px] text-foreground">diagram.webp</p>
              <p class="font-mono text-[10px] text-muted-foreground">/static/images</p>
            </div>
          </div>
        </article>

        <!-- Card 4: Keep Your Stack -->
        <article
          class="flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6"
        >
          <div class="space-y-2">
            <h3 class="text-base font-semibold tracking-tight text-foreground">
              Keep your static generator
            </h3>
            <p class="text-sm leading-relaxed text-muted-foreground">
              {m.feature_templates_desc()}
            </p>
          </div>

          <div class="space-y-3">
            <div class="grid grid-cols-2 gap-1.5">
              {#each supportedStacks as stack (stack.name)}
                <div
                  class="flex items-center justify-between rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
                >
                  <span class="font-medium text-foreground">{stack.name}</span>
                  <span class="truncate pl-1 font-mono text-[10px] text-muted-foreground">
                    {stack.meta}
                  </span>
                </div>
              {/each}
            </div>
            <a
              href="https://github.com/light-cms"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              <span>{m.feature_templates_learn_more()}</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>
        </article>

        <!-- Card 5: 30 Languages -->
        <article
          class="flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6 md:col-span-2 lg:col-span-1"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2">
              <h3 class="text-base font-semibold tracking-tight text-foreground">
                30 workspace languages
              </h3>
              <p class="text-sm leading-relaxed text-muted-foreground">
                Built-in localization across 30 languages with full RTL and LTR layout support for global writing teams.
              </p>
            </div>
            <div class="rounded-xl border border-border bg-background p-1.5">
              <LottieIcon src="/globe.lottie" sizeClass="size-10" />
            </div>
          </div>

          <div class="space-y-2 rounded-xl border border-border bg-background p-3">
            <div class="flex items-center justify-between border-b border-border pb-2 text-xs">
              <span class="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Globe size={13} class="text-primary" aria-hidden="true" />
                <span>Locale switcher</span>
              </span>
              <span class="font-mono text-[11px] text-muted-foreground">30 locales</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              {#each sampleLanguages as lang (lang.code)}
                <div class="flex items-center justify-between rounded border border-border bg-muted/30 px-2 py-1 text-[11px]">
                  <span class="truncate text-foreground">{lang.label}</span>
                  <span class="font-mono text-[10px] text-muted-foreground">{lang.code}</span>
                </div>
              {/each}
            </div>
          </div>
        </article>
      </div>

      <!-- Middle Row 2: 3 Cards -->
      <div class="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
        <!-- Card 6: Everything Stays in Git -->
        <article
          class="flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6"
        >
          <div class="space-y-2">
            <h3 class="text-base font-semibold tracking-tight text-foreground">
              Everything stays in Git
            </h3>
            <p class="text-sm leading-relaxed text-muted-foreground">
              {m.feature_git_desc()}
            </p>
          </div>

          <pre
            class="overflow-x-auto rounded-xl border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground"
          ><span class="text-muted-foreground">commit content/posts/welcome.md</span>
---
title: "Hello, LightCMS"
draft: false
---</pre>
        </article>

        <!-- Card 7: AI Writing Copilot -->
        <article
          class="flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2">
              <h3 class="text-base font-semibold tracking-tight text-foreground">
                {m.feature_copilot_title()}
              </h3>
              <p class="text-sm leading-relaxed text-muted-foreground">
                {m.feature_copilot_desc()}
              </p>
            </div>
            <div class="rounded-xl border border-border bg-background p-1.5">
              <LottieIcon src="/ai.lottie" sizeClass="size-10" />
            </div>
          </div>

          <div class="space-y-2 rounded-xl border border-border bg-background p-3 text-xs">
            <div class="flex items-center gap-2 font-mono text-[11px] text-primary">
              <Sparkles size={13} aria-hidden="true" />
              <span>OpenAI-compatible endpoint</span>
            </div>
            <p class="leading-relaxed text-muted-foreground">
              Stream draft continuations, summaries, or frontmatter adjustments directly inside the editor.
            </p>
          </div>
        </article>

        <!-- Card 8: MCP & WebMCP -->
        <article
          class="flex min-w-0 flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6 md:col-span-2 lg:col-span-1"
        >
          <div class="space-y-2">
            <h3 class="text-base font-semibold tracking-tight text-foreground">
              MCP &amp; WebMCP ready
            </h3>
            <p class="text-sm leading-relaxed text-muted-foreground">
              Connect AI assistants over OAuth-protected <span class="font-mono text-xs text-foreground">/api/mcp</span> or browser WebMCP tools with explicit user consent.
            </p>
          </div>

          <div class="space-y-1.5 rounded-xl border border-border bg-background p-3">
            {#each mcpTools as tool (tool)}
              <div class="flex items-center gap-2 rounded border border-border bg-muted/30 px-2.5 py-1.5 font-mono text-[11px] text-foreground">
                <Terminal size={12} class="shrink-0 text-primary" aria-hidden="true" />
                <span class="truncate">{tool}</span>
              </div>
            {/each}
          </div>
        </article>
      </div>

      <!-- Bottom Row: 3 Compact Capability Cards -->
      <div class="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
        <!-- Card 9: Branch-First Publishing -->
        <article class="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-6">
          <div class="flex items-center gap-2 text-foreground">
            <GitBranch size={16} class="shrink-0 text-primary" aria-hidden="true" />
            <h3 class="text-base font-semibold tracking-tight">Branch-first drafts</h3>
          </div>
          <p class="text-sm leading-relaxed text-muted-foreground">
            Create branches from the console, edit entries in isolation, and review changes through pull requests before merging.
          </p>
        </article>

        <!-- Card 10: Newsy Newsletter Sync -->
        <article class="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-6">
          <div class="flex items-center gap-2 text-foreground">
            <Mail size={16} class="shrink-0 text-primary" aria-hidden="true" />
            <h3 class="text-base font-semibold tracking-tight">Newsy newsletter sync</h3>
          </div>
          <p class="text-sm leading-relaxed text-muted-foreground">
            Pair your repo with <a href={localizeHref("/docs/newsletter-newsy")} class="font-medium text-primary underline-offset-4 hover:underline">Newsy</a> to notify subscribers when new Markdown posts land in Git.
          </p>
        </article>

        <!-- Card 11: Eco-friendly Static Delivery -->
        <article class="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-6 md:col-span-2 lg:col-span-1">
          <div class="flex items-center gap-2 text-foreground">
            <Leaf size={16} class="shrink-0 text-primary" aria-hidden="true" />
            <h3 class="text-base font-semibold tracking-tight">Zero-database static delivery</h3>
          </div>
          <p class="text-sm leading-relaxed text-muted-foreground">
            {m.footer_carbon_proof()} <a href={localizeHref("/docs/building-a-greener-web")} class="font-medium text-primary underline-offset-4 hover:underline">Read why</a>.
          </p>
        </article>
      </div>
    </div>
  </section>

  <!-- Section 2: Role-based 3-Column Section -->
  <section class="space-y-10 sm:space-y-12" aria-labelledby="roles-section-title">
    <div class="mx-auto max-w-2xl space-y-3 text-center">
      <h2
        id="roles-section-title"
        class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl"
      >
        A CMS for everyone shipping your site.
      </h2>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
      <!-- Column 1: For developers -->
      <article class="flex min-w-0 flex-col justify-between gap-6 rounded-2xl border border-border bg-card p-6 sm:p-7">
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2">
              <h3 class="text-lg font-semibold tracking-tight text-foreground">For developers</h3>
              <p class="text-sm leading-relaxed text-muted-foreground">
                Keep your Markdown files, YAML or TOML frontmatter schema, and existing CI/CD deploys untouched.
              </p>
            </div>
            <div class="rounded-xl border border-border bg-background p-1.5">
              <LottieIcon src="/developer.lottie" sizeClass="size-11" />
            </div>
          </div>
          <a
            href={localizeHref("/docs/getting-started-with-lightcms")}
            class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
          >
            <Code size={14} aria-hidden="true" />
            <span>{m.hero_cta_docs()}</span>
          </a>
        </div>

        <pre
          class="overflow-x-auto rounded-xl border border-border bg-background p-4 font-mono text-[11px] leading-relaxed text-foreground"
        >content/posts/hello.md
---
title: "Release notes"
date: 2026-12-22
draft: false
tags:
  - astro
  - markdown
---</pre>
      </article>

      <!-- Column 2: For writers & editors -->
      <article class="flex min-w-0 flex-col justify-between gap-6 rounded-2xl border border-border bg-card p-6 sm:p-7">
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2">
              <h3 class="text-lg font-semibold tracking-tight text-foreground">For writers</h3>
              <p class="text-sm leading-relaxed text-muted-foreground">
                Fill in structured fields for titles, dates, and tags, use voice dictation, and publish without opening a terminal.
              </p>
            </div>
            <div class="rounded-xl border border-border bg-background p-1.5">
              <LottieIcon src="/bloggers.lottie" sizeClass="size-11" />
            </div>
          </div>
          <a
            href="/demo"
            class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
          >
            <span>{m.hero_cta_demo()}</span>
          </a>
        </div>

        <div class="space-y-3 rounded-xl border border-border bg-background p-4 text-xs">
          <div class="space-y-1">
            <span class="block font-medium text-muted-foreground">Title</span>
            <div class="rounded-md border border-border bg-muted/30 px-2.5 py-1.5 font-medium text-foreground">
              Notes from the static web
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div class="space-y-1">
              <span class="block font-medium text-muted-foreground">Date</span>
              <div class="rounded-md border border-border bg-muted/30 px-2.5 py-1.5 font-mono text-[11px] text-foreground">
                2026-12-22
              </div>
            </div>
            <div class="space-y-1">
              <span class="block font-medium text-muted-foreground">Status</span>
              <div class="rounded-md border border-border bg-muted/30 px-2.5 py-1.5 font-mono text-[11px] text-primary">
                Ready to publish
              </div>
            </div>
          </div>
        </div>
      </article>

      <!-- Column 3: For self-hosters & teams -->
      <article class="flex min-w-0 flex-col justify-between gap-6 rounded-2xl border border-border bg-card p-6 sm:p-7">
        <div class="space-y-4">
          <div class="space-y-2">
            <h3 class="text-lg font-semibold tracking-tight text-foreground">For self-hosters</h3>
            <p class="text-sm leading-relaxed text-muted-foreground">
              Run LightCMS on your own infrastructure with your GitHub App, passkeys, magic links, and 24 built-in themes.
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <a
              href={localizeHref("/docs/self-hosting-lightcms")}
              class="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Self-hosting guide</span>
            </a>
            <a
              href={SITE.repository}
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <KeyRound size={14} aria-hidden="true" />
              <span>Source</span>
            </a>
          </div>
        </div>

        <dl class="space-y-2 rounded-xl border border-border bg-background p-4 text-xs">
          {#each selfHostChecklist as item (item.label)}
            <div class="flex items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-b-0 last:pb-0">
              <dt class="text-muted-foreground">{item.label}</dt>
              <dd class="text-right font-mono text-[11px] font-medium text-foreground">{item.value}</dd>
            </div>
          {/each}
        </dl>
      </article>
    </div>
  </section>
</div>
