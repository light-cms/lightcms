<script lang="ts">
import Bold from "@lucide/svelte/icons/bold";
import Check from "@lucide/svelte/icons/check";
import Copy from "@lucide/svelte/icons/copy";
import FileCode from "@lucide/svelte/icons/file-code";
import FileText from "@lucide/svelte/icons/file-text";
import FolderOpen from "@lucide/svelte/icons/folder-open";
import GitBranch from "@lucide/svelte/icons/git-branch";
import Heading2 from "@lucide/svelte/icons/heading-2";
import ImageIcon from "@lucide/svelte/icons/image";
import Italic from "@lucide/svelte/icons/italic";
import List from "@lucide/svelte/icons/list";
import Mic from "@lucide/svelte/icons/mic";
import Terminal from "@lucide/svelte/icons/terminal";
import TextQuote from "@lucide/svelte/icons/text-quote";

import { Button, Input, Label, Tabs, Textarea } from "bits-ui";
import { tick } from "svelte";
import { asset } from "$app/paths";

type PreviewTab = "editor" | "markdown";
type FormatKind = "bold" | "italic" | "heading" | "quote" | "list";
type CollectionKey = "posts" | "docs" | "pages";

interface SampleDocument {
	collectionLabel: string;
	folderPath: string;
	title: string;
	author: string;
	description: string;
	tags: string[];
	body: string;
}

const SAMPLE_DOCS: Record<CollectionKey, SampleDocument> = {
	posts: {
		collectionLabel: "Posts",
		folderPath: "content/posts",
		title: "Hello, LightCMS",
		author: "LightCMS Team",
		description:
			"Edit Markdown in the browser while Git stays the source of truth.",
		tags: ["hugo", "markdown"],
		body: "LightCMS lets writers edit frontmatter and Markdown without leaving the browser.\n\n- Keep every post as plain text inside your Git repository\n- Dictate drafts by voice or check grammar locally with Harper\n- Switch to raw Markdown whenever you want to inspect the diff\n\n> Every save writes clean frontmatter and Markdown straight to your branch.",
	},
	docs: {
		collectionLabel: "Docs",
		folderPath: "content/docs",
		title: "Connecting your repository",
		author: "Maintainers",
		description:
			"Install the GitHub App and pick your branch and content folder.",
		tags: ["astro", "git"],
		body: "Connect any Hugo, Astro, Zola, Jekyll, or SvelteKit repository in minutes.\n\n## How publishing works\n\nLightCMS reads your existing Markdown files and commits updates straight to your selected branch.",
	},
	pages: {
		collectionLabel: "Pages",
		folderPath: "content/pages",
		title: "About our studio",
		author: "Editorial",
		description: "Static pages delivered fast from your edge CDN.",
		tags: ["zola", "markdown"],
		body: "Static sites serve prerendered HTML from global edge caches with zero database overhead per visit.\n\n> LightCMS only runs while someone is editing.",
	},
};

const AVAILABLE_TAGS = ["hugo", "astro", "zola", "markdown", "git"] as const;

let activeCollection = $state<CollectionKey>("posts");
let activeTab = $state<PreviewTab>("editor");
let title = $state(SAMPLE_DOCS.posts.title);
let author = $state(SAMPLE_DOCS.posts.author);
let description = $state(SAMPLE_DOCS.posts.description);
let selectedTags = $state<string[]>([...SAMPLE_DOCS.posts.tags]);
let body = $state(SAMPLE_DOCS.posts.body);

let copyState = $state<"idle" | "copied" | "failed">("idle");
let demoSaved = $state(false);
let textareaEl: HTMLTextAreaElement | null = $state(null);

const currentDoc = $derived(SAMPLE_DOCS[activeCollection]);
const slug = $derived(buildSlug(title));
const wordCount = $derived(countWords(body));
const markdownDocument = $derived(
	buildMarkdownDocument(title, author, description, selectedTags, body),
);

function selectCollection(key: CollectionKey): void {
	const next = SAMPLE_DOCS[key];
	activeCollection = key;
	title = next.title;
	author = next.author;
	description = next.description;
	selectedTags = [...next.tags];
	body = next.body;
	demoSaved = false;
}

function buildSlug(rawTitle: string): string {
	const cleaned = rawTitle
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	if (cleaned.length === 0) {
		return "untitled-post";
	}
	return cleaned;
}

function countWords(text: string): number {
	const trimmed = text.trim();
	if (trimmed.length === 0) {
		return 0;
	}
	return trimmed.split(/\s+/).length;
}

function escapeYamlString(value: string): string {
	return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

function buildMarkdownDocument(
	postTitle: string,
	postAuthor: string,
	postDescription: string,
	tags: readonly string[],
	postBody: string,
): string {
	const safeTitle = escapeYamlString(postTitle.trim() || "Untitled entry");
	const safeAuthor = escapeYamlString(postAuthor.trim() || "Author");
	const safeDesc = escapeYamlString(postDescription.trim());
	const tagLines =
		tags.length > 0 ? tags.map((tag) => `  - ${tag}`).join("\n") : "  - post";

	const lines = ["---", `title: "${safeTitle}"`, `author: "${safeAuthor}"`];

	if (safeDesc.length > 0) {
		lines.push(`description: "${safeDesc}"`);
	}

	lines.push("tags:", tagLines, "---", "", postBody.trim());

	return lines.join("\n");
}

function toggleTag(tag: string): void {
	if (selectedTags.includes(tag)) {
		if (selectedTags.length === 1) {
			return;
		}
		selectedTags = selectedTags.filter((item) => item !== tag);
		return;
	}
	selectedTags = [...selectedTags, tag];
}

async function applyFormat(kind: FormatKind): Promise<void> {
	if (!textareaEl) {
		return;
	}

	const start = textareaEl.selectionStart;
	const end = textareaEl.selectionEnd;
	const selected = body.slice(start, end);
	const before = body.slice(0, start);
	const after = body.slice(end);

	let replacement = selected;
	let cursorOffsetStart = start;
	let cursorOffsetEnd = end;

	if (kind === "bold") {
		const content = selected.length > 0 ? selected : "bold text";
		replacement = `**${content}**`;
		cursorOffsetStart = start + 2;
		cursorOffsetEnd = start + 2 + content.length;
	} else if (kind === "italic") {
		const content = selected.length > 0 ? selected : "italic text";
		replacement = `*${content}*`;
		cursorOffsetStart = start + 1;
		cursorOffsetEnd = start + 1 + content.length;
	} else if (kind === "heading") {
		const content = selected.length > 0 ? selected : "Section heading";
		replacement = `## ${content}`;
		cursorOffsetStart = start + 3;
		cursorOffsetEnd = start + 3 + content.length;
	} else if (kind === "quote") {
		const content = selected.length > 0 ? selected : "Quoted line";
		replacement = `> ${content}`;
		cursorOffsetStart = start + 2;
		cursorOffsetEnd = start + 2 + content.length;
	} else {
		const content = selected.length > 0 ? selected : "List item";
		replacement = `- ${content}`;
		cursorOffsetStart = start + 2;
		cursorOffsetEnd = start + 2 + content.length;
	}

	body = `${before}${replacement}${after}`;
	await tick();
	textareaEl.focus();
	textareaEl.setSelectionRange(cursorOffsetStart, cursorOffsetEnd);
}

function triggerDemoSave(): void {
	demoSaved = true;
	setTimeout(() => {
		demoSaved = false;
	}, 2600);
}

async function copyMarkdown(): Promise<void> {
	try {
		await navigator.clipboard.writeText(markdownDocument);
		copyState = "copied";
		setTimeout(() => {
			copyState = "idle";
		}, 2000);
	} catch {
		copyState = "failed";
	}
}

function getCollectionNavClass(key: CollectionKey): string {
	const base =
		"btn btn-sm min-h-11 w-full justify-between px-3 py-2 text-left text-xs font-medium";
	if (activeCollection === key) {
		return `${base} preset-tonal font-semibold text-surface-950-50`;
	}
	return `${base} text-surface-700-300 hover:preset-tonal hover:text-surface-950-50`;
}
</script>

<div
  class="card preset-outlined-surface-200-800 bg-surface-100-900 min-w-0 overflow-hidden rounded-2xl shadow-sm"
>
  <div class="grid grid-cols-1 lg:grid-cols-[240px_1fr]">
    <aside
      aria-label="Preview workspace navigation"
      class="flex flex-col justify-between border-b border-surface-200-800 bg-surface-200-800/35 p-4 lg:border-r lg:border-b-0"
    >
      <div class="space-y-5">
        <div
          class="flex items-center justify-between gap-2 rounded-lg border border-surface-200-800 bg-surface-50-950 px-3 py-2"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <span
              class="grid size-7 shrink-0 place-items-center rounded-md border border-surface-200-800 bg-surface-100-900 p-1"
            >
              <img
                src={asset("logo-mark.png")}
                alt="Journal Site workspace logo"
                width="20"
                height="20"
                class="size-full object-contain"
              />
            </span>
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-surface-950-50">
                Journal Site
              </p>
              <p
                class="flex items-center gap-1 truncate font-mono text-[11px] text-surface-700-300"
              >
                <GitBranch
                  size={11}
                  class="shrink-0 text-primary-600-400"
                  aria-hidden="true"
                />
                <span>main</span>
              </p>
            </div>
          </div>
        </div>

        <div class="space-y-1.5">
          <p
            class="px-2 text-[11px] font-semibold tracking-wide text-surface-700-300"
          >
            Collections
          </p>
          <div class="grid grid-cols-3 gap-1 lg:grid-cols-1">
            <Button.Root
              type="button"
              onclick={() => selectCollection("posts")}
              class={getCollectionNavClass("posts")}
            >
              <span class="flex items-center gap-2 truncate">
                <FileText
                  size={14}
                  class="shrink-0 text-primary-600-400"
                  aria-hidden="true"
                />
                <span>Posts</span>
              </span>
              <span
                class="hidden font-mono text-[11px] text-surface-700-300 lg:inline"
              >
                12
              </span>
            </Button.Root>
            <Button.Root
              type="button"
              onclick={() => selectCollection("docs")}
              class={getCollectionNavClass("docs")}
            >
              <span class="flex items-center gap-2 truncate">
                <FolderOpen size={14} class="shrink-0" aria-hidden="true" />
                <span>Docs</span>
              </span>
              <span
                class="hidden font-mono text-[11px] text-surface-700-300 lg:inline"
              >
                8
              </span>
            </Button.Root>
            <Button.Root
              type="button"
              onclick={() => selectCollection("pages")}
              class={getCollectionNavClass("pages")}
            >
              <span class="flex items-center gap-2 truncate">
                <FileCode size={14} class="shrink-0" aria-hidden="true" />
                <span>Pages</span>
              </span>
              <span
                class="hidden font-mono text-[11px] text-surface-700-300 lg:inline"
              >
                4
              </span>
            </Button.Root>
          </div>
        </div>

        <!-- Workspace capabilities summary -->
        <div class="hidden space-y-1.5 lg:block">
          <p
            class="px-2 text-[11px] font-semibold tracking-wide text-surface-700-300"
          >
            Workspace Tools
          </p>
          <ul class="space-y-1 text-xs text-surface-700-300">
            <li class="flex items-center gap-2 rounded-lg px-3 py-1.5">
              <ImageIcon size={14} class="shrink-0" aria-hidden="true" />
              <span>/static/images (.webp)</span>
            </li>
            <li class="flex items-center gap-2 rounded-lg px-3 py-1.5">
              <Mic size={14} class="shrink-0" aria-hidden="true" />
              <span>Voice &amp; Harper</span>
            </li>
            <li class="flex items-center gap-2 rounded-lg px-3 py-1.5">
              <Terminal size={14} class="shrink-0" aria-hidden="true" />
              <span>Copilot &amp; MCP</span>
            </li>
          </ul>
        </div>
      </div>

      <div class="mt-4 hidden border-t border-surface-200-800 pt-3 lg:block">
        <p class="font-mono text-[11px] text-surface-700-300">
          {currentDoc.folderPath}/{slug}.md
        </p>
      </div>
    </aside>

    <Tabs.Root
      bind:value={activeTab}
      class="flex min-w-0 flex-col justify-between"
    >
      <!-- Top Bar -->
      <div
        class="flex flex-wrap items-center justify-between gap-3 border-b border-surface-200-800 bg-surface-100-900 px-4 py-3 sm:px-6"
      >
        <div class="flex min-w-0 items-center gap-2 text-xs">
          <span class="text-surface-700-300">{currentDoc.collectionLabel}</span>
          <span class="text-surface-700-300" aria-hidden="true">/</span>
          <span class="truncate font-semibold text-surface-950-50">
            Editing "{title.trim() || "Untitled entry"}"
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <Tabs.List
            aria-label="Preview mode"
            class="mb-0 flex gap-1 rounded-lg border border-surface-200-800 bg-surface-50-950 p-0.5 pb-0.5"
          >
            <Tabs.Trigger
              value="editor"
              class="btn-xs min-h-11 px-3 py-1.5 text-xs font-semibold data-[state=active]:preset-filled-primary-500"
            >
              Editor
            </Tabs.Trigger>
            <Tabs.Trigger
              value="markdown"
              class="btn-xs min-h-11 px-3 py-1.5 text-xs font-semibold data-[state=active]:preset-filled-primary-500"
            >
              Source (.md)
            </Tabs.Trigger>
          </Tabs.List>

          <Button.Root
            type="button"
            onclick={triggerDemoSave}
            class="btn btn-sm preset-filled-primary-500 min-h-11 gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
          >
            {#if demoSaved}
              <Check size={14} aria-hidden="true" />
              <span>Preview updated</span>
            {:else}
              <span>Save</span>
            {/if}
          </Button.Root>
        </div>
      </div>

      <Tabs.Content value="editor" class="space-y-5 p-4 sm:p-6">
        <!-- Frontmatter fields -->
        <div class="space-y-4">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <Label.Root
                  for="preview-title"
                  class="label-text font-semibold text-surface-950-50"
                >
                  Title
                </Label.Root>
                <span class="badge preset-tonal font-mono text-[10px]">
                  Required
                </span>
              </div>
              <Input.Root
                id="preview-title"
                type="text"
                bind:value={title}
                class="input min-h-11 text-sm"
              />
            </div>

            <div class="space-y-1.5">
              <Label.Root
                for="preview-author"
                class="label-text block font-semibold text-surface-950-50"
              >
                Author
              </Label.Root>
              <Input.Root
                id="preview-author"
                type="text"
                bind:value={author}
                class="input min-h-11 text-sm"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <Label.Root
              for="preview-description"
              class="label-text block font-semibold text-surface-950-50"
            >
              Description
            </Label.Root>
            <Input.Root
              id="preview-description"
              type="text"
              bind:value={description}
              class="input min-h-11 text-sm"
            />
          </div>

          <div class="space-y-1.5">
            <span class="label-text block font-semibold text-surface-950-50">
              Tags
            </span>
            <div
              class="flex flex-wrap gap-2"
              role="group"
              aria-label="Post tags"
            >
              {#each AVAILABLE_TAGS as tag (tag)}
                {const isSelected = $derived(selectedTags.includes(tag))}
                <Button.Root
                  type="button"
                  aria-pressed={isSelected}
                  onclick={() => toggleTag(tag)}
                  class="chip min-h-11 px-3 py-1.5 font-mono text-xs font-medium {isSelected
                    ? 'preset-filled-primary-500'
                    : 'preset-outlined-surface-200-800 bg-surface-50-950 hover:preset-tonal'}"
                >
                  {tag}
                </Button.Root>
              {/each}
            </div>
          </div>
        </div>
        <div class="space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <Label.Root
              for="preview-body"
              class="label-text font-semibold text-surface-950-50"
            >
              Body
            </Label.Root>
            <div
              class="flex flex-wrap items-center gap-1 rounded-lg border border-surface-200-800 bg-surface-50-950 p-0.5"
              role="toolbar"
              aria-label="Markdown formatting"
            >
              <Button.Root
                type="button"
                aria-label="Insert bold syntax"
                onclick={() => applyFormat("bold")}
                class="btn-icon btn-icon-sm min-h-11 min-w-11 text-surface-700-300 hover:preset-tonal hover:text-surface-950-50"
              >
                <Bold size={14} aria-hidden="true" />
              </Button.Root>
              <Button.Root
                type="button"
                aria-label="Insert italic syntax"
                onclick={() => applyFormat("italic")}
                class="btn-icon btn-icon-sm min-h-11 min-w-11 text-surface-700-300 hover:preset-tonal hover:text-surface-950-50"
              >
                <Italic size={14} aria-hidden="true" />
              </Button.Root>
              <Button.Root
                type="button"
                aria-label="Insert heading syntax"
                onclick={() => applyFormat("heading")}
                class="btn-icon btn-icon-sm min-h-11 min-w-11 text-surface-700-300 hover:preset-tonal hover:text-surface-950-50"
              >
                <Heading2 size={14} aria-hidden="true" />
              </Button.Root>
              <Button.Root
                type="button"
                aria-label="Insert blockquote syntax"
                onclick={() => applyFormat("quote")}
                class="btn-icon btn-icon-sm min-h-11 min-w-11 text-surface-700-300 hover:preset-tonal hover:text-surface-950-50"
              >
                <TextQuote size={14} aria-hidden="true" />
              </Button.Root>
              <Button.Root
                type="button"
                aria-label="Insert list item syntax"
                onclick={() => applyFormat("list")}
                class="btn-icon btn-icon-sm min-h-11 min-w-11 text-surface-700-300 hover:preset-tonal hover:text-surface-950-50"
              >
                <List size={14} aria-hidden="true" />
              </Button.Root>
            </div>
          </div>

          <Textarea.Root
            id="preview-body"
            bind:ref={textareaEl}
            bind:value={body}
            rows={6}
            class="textarea p-3.5 text-sm leading-relaxed"
          />
        </div>
      </Tabs.Content>
      <Tabs.Content value="markdown" class="space-y-3 p-4 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="font-mono text-xs text-surface-700-300">
            {currentDoc.folderPath}/{slug}.md
          </p>
          <Button.Root
            type="button"
            onclick={copyMarkdown}
            class="btn btn-xs preset-outlined-surface-200-800 bg-surface-50-950 min-h-11 gap-1.5 px-3 py-1.5 font-semibold hover:preset-tonal"
          >
            {#if copyState === "copied"}
              <Check size={14} aria-hidden="true" />
              <span>Copied</span>
            {:else}
              <Copy size={14} aria-hidden="true" />
              <span>Copy Markdown</span>
            {/if}
          </Button.Root>
        </div>

        {#if copyState === "failed"}
          <p class="text-xs font-medium text-error-600-400" role="status">
            Clipboard access is unavailable in this browser. Select the text
            below to copy.
          </p>
        {/if}

        <pre
          class="max-h-96 overflow-auto rounded-lg border border-surface-200-800 bg-surface-50-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-surface-950-50">{markdownDocument}</pre>
      </Tabs.Content>
      <div
        class="flex flex-wrap items-center justify-between gap-2 border-t border-surface-200-800 bg-surface-200-800/25 px-4 py-2.5 text-xs text-surface-700-300 sm:px-6"
      >
        <span class="font-mono">
          {wordCount}
          {wordCount === 1 ? "word" : "words"}
        </span>
        <a
          href="/demo"
          class="anchor inline-flex min-h-11 items-center font-semibold"
        >
          Open the full editor
        </a>
      </div>
    </Tabs.Root>
  </div>
</div>
