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
  <section
    id="features"
    class="space-y-10 sm:space-y-12"
    aria-labelledby="features-section-title"
  >
    <div class="mx-auto max-w-2xl space-y-3 text-center">
      <h2
        id="features-section-title"
        class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl lg:text-4xl"
      >
        {m.features_headline()}
      </h2>
      <p class="text-sm leading-relaxed text-surface-700-300 sm:text-base">
        Writers get structured forms, rich text, and voice dictation. Your
        repository keeps plain Markdown, branches, and complete Git history.
      </p>
    </div>

    <div class="space-y-4 sm:space-y-5">
      <div class="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-6 rounded-2xl p-6 sm:p-7"
        >
          <div class="space-y-2">
            <h3
              class="text-lg font-semibold tracking-tight text-surface-950-50"
            >
              An editor built around your content.
            </h3>
            <p class="text-sm leading-relaxed text-surface-700-300">
                Frontmatter schema with an editor which makes you feel like a writer again
            </p>
          </div>

          <div
            class="rounded-xl border border-surface-200-800 bg-surface-50-950 p-4"
          >
            <div
              class="flex flex-wrap items-center justify-between gap-2 border-b border-surface-200-800 pb-3"
            >
              <div
                class="flex items-center gap-1.5 text-xs font-medium text-surface-700-300"
              >
                <span
                  class="rounded border border-surface-200-800 bg-surface-200-800/50 px-2 py-1 text-surface-950-50"
                >
                  Paragraph
                </span>
                <span class="px-1.5 font-bold text-surface-950-50">B</span>
                <span class="px-1.5 italic">I</span>
                <span class="px-1.5 font-mono">&lt;/&gt;</span>
              </div>
              <div
                class="inline-flex rounded-md border border-surface-200-800 bg-surface-200-800/40 p-0.5 text-[11px] font-medium"
              >
                <span
                  class="rounded bg-surface-100-900 px-2 py-0.5 text-surface-950-50 shadow-2xs"
                >
                  Editor
                </span>
                <span class="px-2 py-0.5 text-surface-700-300">Source</span>
              </div>
            </div>
            <div class="mt-3 space-y-2">
              <p class="text-sm font-semibold text-surface-950-50">
                Good writing starts with plain files.
              </p>
              <p class="text-xs leading-relaxed text-surface-700-300">
                Edit titles, tags, dates, and body prose together without
                touching terminal commands or YAML syntax by hand.
              </p>
            </div>
          </div>
        </article>
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-6 rounded-2xl p-6 sm:p-7"
        >
          <div class="flex items-start justify-between gap-4">
            <div class="space-y-2">
              <h3
                class="text-lg font-semibold tracking-tight text-surface-950-50"
              >
                {m.feature_content_creation_title()}. Proofread locally.
              </h3>
              <p class="text-sm leading-relaxed text-surface-700-300">
                {m.feature_content_creation_desc()}
              </p>
            </div>
            <div
              class="card preset-outlined-surface-200-800 rounded-xl bg-surface-50-950 p-2"
            >
              <LottieIcon src="/speak.lottie" sizeClass="size-11" />
            </div>
          </div>

          <div
            class="space-y-3 rounded-xl border border-surface-200-800 bg-surface-50-950 p-4"
          >
            <div
              class="flex flex-wrap items-center justify-between gap-2 border-b border-surface-200-800 pb-3"
            >
              <span
                class="inline-flex items-center gap-2 text-xs font-semibold text-surface-950-50"
              >
                <Mic
                  size={14}
                  class="text-primary-600-400"
                  aria-hidden="true"
                />
                <span>Dictation widget</span>
              </span>
              <span class="font-mono text-[11px] text-surface-700-300">
                Wit.ai · Deepgram · AssemblyAI · Whisper
              </span>
            </div>
            <div
              class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-surface-200-800 bg-surface-200-800/35 px-3 py-2 text-xs"
            >
              <span class="text-surface-700-300">Harper grammar check</span>
              <span
                class="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-primary-600-400"
              >
                <Check size={12} aria-hidden="true" />
                <span>In-browser</span>
              </span>
            </div>
          </div>
        </article>
      </div>

      <!-- Middle Row 1: 3 Cards -->
      <div
        class="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3"
      >
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-5 rounded-2xl p-6"
        >
          <div class="space-y-2">
            <h3
              class="text-base font-semibold tracking-tight text-surface-950-50"
            >
              Automatic WebP media pipeline
            </h3>
            <p class="text-sm leading-relaxed text-surface-700-300">
              Upload JPG or PNG assets inside the editor. LightCMS converts them
              to WebP and commits them to <span
                class="font-mono text-xs text-surface-950-50"
              >
                /static/images
              </span>.
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div
              class="rounded-lg border border-surface-200-800 bg-surface-50-950 p-2.5"
            >
              <div
                class="flex h-14 items-center justify-center rounded border border-surface-200-800 bg-surface-200-800/40"
              >
                <ImageIcon
                  size={18}
                  class="text-surface-700-300"
                  aria-hidden="true"
                />
              </div>
              <p
                class="mt-2 truncate font-mono text-[11px] text-surface-950-50"
              >
                cover.webp
              </p>
              <p class="font-mono text-[10px] text-surface-700-300">
                Optimized
              </p>
            </div>
            <div
              class="rounded-lg border border-surface-200-800 bg-surface-50-950 p-2.5"
            >
              <div
                class="flex h-14 items-center justify-center rounded border border-surface-200-800 bg-surface-200-800/40"
              >
                <ImageIcon
                  size={18}
                  class="text-surface-700-300"
                  aria-hidden="true"
                />
              </div>
              <p
                class="mt-2 truncate font-mono text-[11px] text-surface-950-50"
              >
                diagram.webp
              </p>
              <p class="font-mono text-[10px] text-surface-700-300">
                /static/images
              </p>
            </div>
          </div>
        </article>

        <!-- Card 4: Keep Your Stack -->
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-5 rounded-2xl p-6"
        >
          <div class="space-y-2">
            <h3
              class="text-base font-semibold tracking-tight text-surface-950-50"
            >
              Keep your static generator
            </h3>
            <p class="text-sm leading-relaxed text-surface-700-300">
              {m.feature_templates_desc()}
            </p>
          </div>

          <div class="space-y-3">
            <div class="grid grid-cols-2 gap-1.5">
              {#each supportedStacks as stack (stack.name)}
                <div
                  class="flex items-center justify-between rounded-md border border-surface-200-800 bg-surface-50-950 px-2.5 py-1.5 text-xs"
                >
                  <span class="font-medium text-surface-950-50">
                    {stack.name}
                  </span>
                  <span
                    class="truncate pl-1 font-mono text-[10px] text-surface-700-300"
                  >
                    {stack.meta}
                  </span>
                </div>
              {/each}
            </div>
            <a
              href="https://github.com/light-cms"
              target="_blank"
              rel="noopener noreferrer"
              class="anchor inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold"
            >
              <span>{m.feature_templates_learn_more()}</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>
        </article>

        <!-- Card 5: 30 Languages -->
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-5 rounded-2xl p-6 md:col-span-2 lg:col-span-1"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2">
              <h3
                class="text-base font-semibold tracking-tight text-surface-950-50"
              >
                30 workspace languages
              </h3>
              <p class="text-sm leading-relaxed text-surface-700-300">
                Built-in localization across 30 languages with full RTL and LTR
                layout support for global writing teams.
              </p>
            </div>
            <div
              class="card preset-outlined-surface-200-800 rounded-xl bg-surface-50-950 p-1.5"
            >
              <LottieIcon src="/globe.lottie" sizeClass="size-10" />
            </div>
          </div>

          <div
            class="space-y-2 rounded-xl border border-surface-200-800 bg-surface-50-950 p-3"
          >
            <div
              class="flex items-center justify-between border-b border-surface-200-800 pb-2 text-xs"
            >
              <span
                class="inline-flex items-center gap-1.5 font-medium text-surface-950-50"
              >
                <Globe
                  size={13}
                  class="text-primary-600-400"
                  aria-hidden="true"
                />
                <span>Locale switcher</span>
              </span>
              <span class="font-mono text-[11px] text-surface-700-300">
                30 locales
              </span>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              {#each sampleLanguages as lang (lang.code)}
                <div
                  class="flex items-center justify-between rounded border border-surface-200-800 bg-surface-200-800/30 px-2 py-1 text-[11px]"
                >
                  <span class="truncate text-surface-950-50">{lang.label}</span>
                  <span class="font-mono text-[10px] text-surface-700-300">
                    {lang.code}
                  </span>
                </div>
              {/each}
            </div>
          </div>
        </article>
      </div>

      <!-- Middle Row 2: 3 Cards -->
      <div
        class="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3"
      >
        <!-- Card 6: Everything Stays in Git -->
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-5 rounded-2xl p-6"
        >
          <div class="space-y-2">
            <h3
              class="text-base font-semibold tracking-tight text-surface-950-50"
            >
              Everything stays in Git
            </h3>
            <p class="text-sm leading-relaxed text-surface-700-300">
              {m.feature_git_desc()}
            </p>
          </div>

          <pre
            class="overflow-x-auto rounded-xl border border-surface-200-800 bg-surface-50-950 p-3 font-mono text-[11px] leading-relaxed text-surface-950-50"><span
              class="text-surface-700-300">commit content/posts/welcome.md</span
            >
---
title: "Hello, LightCMS"
draft: false
---</pre>
        </article>

        <!-- Card 7: AI Writing Copilot -->
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-5 rounded-2xl p-6"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2">
              <h3
                class="text-base font-semibold tracking-tight text-surface-950-50"
              >
                {m.feature_copilot_title()}
              </h3>
              <p class="text-sm leading-relaxed text-surface-700-300">
                {m.feature_copilot_desc()}
              </p>
            </div>
            <div
              class="card preset-outlined-surface-200-800 rounded-xl bg-surface-50-950 p-1.5"
            >
              <LottieIcon src="/ai.lottie" sizeClass="size-10" />
            </div>
          </div>

          <div
            class="space-y-2 rounded-xl border border-surface-200-800 bg-surface-50-950 p-3 text-xs"
          >
            <div
              class="flex items-center gap-2 font-mono text-[11px] text-primary-600-400"
            >
              <Code size={13} aria-hidden="true" />
              <span>OpenAI-compatible endpoint</span>
            </div>
            <p class="leading-relaxed text-surface-700-300">
              Stream draft continuations, summaries, or frontmatter adjustments
              directly inside the editor.
            </p>
          </div>
        </article>

        <!-- Card 8: MCP & WebMCP -->
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-5 rounded-2xl p-6 md:col-span-2 lg:col-span-1"
        >
          <div class="space-y-2">
            <h3
              class="text-base font-semibold tracking-tight text-surface-950-50"
            >
              MCP &amp; WebMCP ready
            </h3>
            <p class="text-sm leading-relaxed text-surface-700-300">
              Connect AI assistants over OAuth-protected <span
                class="font-mono text-xs text-surface-950-50"
              >
                /api/mcp
              </span> or browser WebMCP tools with explicit user consent.
            </p>
          </div>

          <div
            class="space-y-1.5 rounded-xl border border-surface-200-800 bg-surface-50-950 p-3"
          >
            {#each mcpTools as tool (tool)}
              <div
                class="flex items-center gap-2 rounded border border-surface-200-800 bg-surface-200-800/30 px-2.5 py-1.5 font-mono text-[11px] text-surface-950-50"
              >
                <Terminal
                  size={12}
                  class="shrink-0 text-primary-600-400"
                  aria-hidden="true"
                />
                <span class="truncate">{tool}</span>
              </div>
            {/each}
          </div>
        </article>
      </div>

      <!-- Bottom Row: 3 Compact Capability Cards -->
      <div
        class="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3"
      >
        <!-- Card 9: Branch-First Publishing -->
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-3 rounded-2xl p-6"
        >
          <div class="flex items-center gap-2 text-surface-950-50">
            <GitBranch
              size={16}
              class="shrink-0 text-primary-600-400"
              aria-hidden="true"
            />
            <h3 class="text-base font-semibold tracking-tight">
              Branch-first drafts
            </h3>
          </div>
          <p class="text-sm leading-relaxed text-surface-700-300">
            Create branches from the console, edit entries in isolation, and
            review changes through pull requests before merging.
          </p>
        </article>

        <!-- Card 10: Newsy Newsletter Sync -->
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-3 rounded-2xl p-6"
        >
          <div class="flex items-center gap-2 text-surface-950-50">
            <Mail
              size={16}
              class="shrink-0 text-primary-600-400"
              aria-hidden="true"
            />
            <h3 class="text-base font-semibold tracking-tight">
              Newsy newsletter sync
            </h3>
          </div>
          <p class="text-sm leading-relaxed text-surface-700-300">
            Pair your repository with Newsy to notify subscribers when new
            Markdown posts land in Git.
          </p>
          <a
            href={localizeHref("/docs/newsletter-newsy")}
            class="anchor inline-flex min-h-11 items-center text-xs font-semibold"
          >
            Read newsletter setup
          </a>
        </article>

        <!-- Card 11: Eco-friendly Static Delivery -->
        <article
          class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-3 rounded-2xl p-6 md:col-span-2 lg:col-span-1"
        >
          <div class="flex items-center gap-2 text-surface-950-50">
            <Leaf
              size={16}
              class="shrink-0 text-primary-600-400"
              aria-hidden="true"
            />
            <h3 class="text-base font-semibold tracking-tight">
              Zero-database static delivery
            </h3>
          </div>
          <p class="text-sm leading-relaxed text-surface-700-300">
            Pre-rendered static pages are served from CDN caches instead of
            running per-request database queries.
          </p>
          <a
            href={localizeHref("/docs/building-a-greener-web")}
            class="anchor inline-flex min-h-11 items-center text-xs font-semibold"
          >
            Read how static sites save energy
          </a>
        </article>
      </div>
    </div>
  </section>

  <!-- Section 2: Role-based 3-Column Section -->
  <section
    class="space-y-10 sm:space-y-12"
    aria-labelledby="roles-section-title"
  >
    <div class="mx-auto max-w-2xl space-y-3 text-center">
      <h2
        id="roles-section-title"
        class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl lg:text-4xl"
      >
        A CMS for everyone shipping your site.
      </h2>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
      <!-- Column 1: For developers -->
      <article
        class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-6 rounded-2xl p-6 sm:p-7"
      >
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2">
              <h3
                class="text-lg font-semibold tracking-tight text-surface-950-50"
              >
                For developers
              </h3>
              <p class="text-sm leading-relaxed text-surface-700-300">
                Keep your Markdown files, YAML or TOML frontmatter schema, and
                existing CI/CD deploys untouched.
              </p>
            </div>
            <div
              class="card preset-outlined-surface-200-800 rounded-xl bg-surface-50-950 p-1.5"
            >
              <LottieIcon src="/developer.lottie" sizeClass="size-11" />
            </div>
          </div>
          <a
            href={localizeHref("/docs")}
            class="btn btn-sm preset-outlined-surface-200-800 bg-surface-50-950 min-h-11 gap-2 px-4 py-2 text-xs font-semibold hover:preset-tonal"
          >
            <Code size={14} aria-hidden="true" />
            <span>{m.hero_cta_docs()}</span>
          </a>
        </div>

        <pre
          class="overflow-x-auto rounded-xl border border-surface-200-800 bg-surface-50-950 p-4 font-mono text-[11px] leading-relaxed text-surface-950-50">content/posts/hello.md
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
      <article
        class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-6 rounded-2xl p-6 sm:p-7"
      >
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-2">
              <h3
                class="text-lg font-semibold tracking-tight text-surface-950-50"
              >
                For writers
              </h3>
              <p class="text-sm leading-relaxed text-surface-700-300">
                Fill in structured fields for titles, dates, and tags, use voice
                dictation, and publish without opening a terminal.
              </p>
            </div>
            <div
              class="card preset-outlined-surface-200-800 rounded-xl bg-surface-50-950 p-1.5"
            >
              <LottieIcon src="/bloggers.lottie" sizeClass="size-11" />
            </div>
          </div>
          <a
            href="/demo"
            class="btn btn-sm preset-outlined-surface-200-800 bg-surface-50-950 min-h-11 gap-2 px-4 py-2 text-xs font-semibold hover:preset-tonal"
          >
            <span>{m.hero_cta_demo()}</span>
          </a>
        </div>

        <div
          class="space-y-3 rounded-xl border border-surface-200-800 bg-surface-50-950 p-4 text-xs"
        >
          <div class="space-y-1">
            <span class="block font-medium text-surface-700-300">Title</span>
            <div
              class="rounded-md border border-surface-200-800 bg-surface-200-800/30 px-2.5 py-1.5 font-medium text-surface-950-50"
            >
              Notes from the static web
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div class="space-y-1">
              <span class="block font-medium text-surface-700-300">Date</span>
              <div
                class="rounded-md border border-surface-200-800 bg-surface-200-800/30 px-2.5 py-1.5 font-mono text-[11px] text-surface-950-50"
              >
                2026-12-22
              </div>
            </div>
            <div class="space-y-1">
              <span class="block font-medium text-surface-700-300">Status</span>
              <div
                class="rounded-md border border-surface-200-800 bg-surface-200-800/30 px-2.5 py-1.5 font-mono text-[11px] text-primary-600-400"
              >
                Ready to publish
              </div>
            </div>
          </div>
        </div>
      </article>

      <!-- Column 3: For self-hosters & teams -->
      <article
        class="card preset-outlined-surface-200-800 bg-surface-100-900 flex min-w-0 flex-col justify-between gap-6 rounded-2xl p-6 sm:p-7"
      >
        <div class="space-y-4">
          <div class="space-y-2">
            <h3
              class="text-lg font-semibold tracking-tight text-surface-950-50"
            >
              For self-hosters
            </h3>
            <p class="text-sm leading-relaxed text-surface-700-300">
              Run LightCMS on your own infrastructure with your GitHub App,
              passkeys, magic links, and 24 built-in themes.
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <a
              href={localizeHref("/docs/self-hosting-lightcms")}
              class="btn btn-sm preset-outlined-surface-200-800 bg-surface-50-950 min-h-11 gap-2 px-4 py-2 text-xs font-semibold hover:preset-tonal"
            >
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Self-hosting guide</span>
            </a>
            <a
              href={SITE.repository}
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-sm preset-outlined-surface-200-800 bg-surface-50-950 min-h-11 gap-1.5 px-3 py-2 text-xs font-semibold text-surface-700-300 hover:preset-tonal hover:text-surface-950-50"
            >
              <KeyRound size={14} aria-hidden="true" />
              <span>Source</span>
            </a>
          </div>
        </div>

        <dl
          class="space-y-2 rounded-xl border border-surface-200-800 bg-surface-50-950 p-4 text-xs"
        >
          {#each selfHostChecklist as item (item.label)}
            <div
              class="flex items-center justify-between gap-2 border-b border-surface-200-800/60 pb-2 last:border-b-0 last:pb-0"
            >
              <dt class="text-surface-700-300">{item.label}</dt>
              <dd
                class="text-right font-mono text-[11px] font-medium text-surface-950-50"
              >
                {item.value}
              </dd>
            </div>
          {/each}
        </dl>
      </article>
    </div>
  </section>
</div>
