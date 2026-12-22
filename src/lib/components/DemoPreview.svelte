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
import Sparkles from "@lucide/svelte/icons/sparkles";
import TextQuote from "@lucide/svelte/icons/text-quote";
import { tick } from "svelte";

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
		description: "Write in a clean editor while Git stays the source of truth.",
		tags: ["hugo", "markdown"],
		body: "LightCMS lets writers edit frontmatter and Markdown without leaving the browser.\n\n- Keep every post as plain text inside your Git repository\n- Dictate drafts by voice or check grammar in-browser with Harper\n- Switch to raw Markdown whenever you want to inspect the diff\n\n> Every save writes clean frontmatter and Markdown straight to your branch.",
	},
	docs: {
		collectionLabel: "Docs",
		folderPath: "content/docs",
		title: "Connecting your repository",
		author: "Maintainers",
		description: "Install the GitHub App and pick your branch and content folder.",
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
		body: "Static sites serve pre-rendered HTML from global edge caches with zero database overhead per visit.\n\n> LightCMS only runs while someone is editing.",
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
let textareaEl: HTMLTextAreaElement | undefined = $state();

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

	const lines = [
		"---",
		`title: "${safeTitle}"`,
		`author: "${safeAuthor}"`,
	];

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
		const content = selected.length > 0 ? selected : "Quoted takeaway";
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

function handleTabKeydown(event: KeyboardEvent): void {
	if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
		return;
	}
	event.preventDefault();
	activeTab = activeTab === "editor" ? "markdown" : "editor";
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
		"flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors";
	if (activeCollection === key) {
		return `${base} bg-accent text-foreground font-semibold`;
	}
	return `${base} text-muted-foreground hover:bg-accent/60 hover:text-foreground`;
}
</script>

<div
  class="min-w-0 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm"
>
  <div class="grid grid-cols-1 lg:grid-cols-[240px_1fr]">
    <!-- Workspace Sidebar -->
    <aside
      aria-label="Preview workspace navigation"
      class="flex flex-col justify-between border-b border-border bg-muted/35 p-4 lg:border-r lg:border-b-0"
    >
      <div class="space-y-5">
        <!-- Repository & Branch selector preview -->
        <div class="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
          <div class="flex min-w-0 items-center gap-2.5">
            <span
              class="grid size-7 shrink-0 place-items-center rounded-md border border-border bg-card p-1"
            >
              <img
                src="/logo-mark.png"
                alt=""
                width="20"
                height="20"
                class="size-full object-contain"
              />
            </span>
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-foreground">Journal Site</p>
              <p class="flex items-center gap-1 truncate font-mono text-[11px] text-muted-foreground">
                <GitBranch size={11} class="shrink-0 text-primary" aria-hidden="true" />
                <span>main</span>
              </p>
            </div>
          </div>
        </div>

        <!-- Collections list -->
        <div class="space-y-1.5">
          <p class="px-2 text-[11px] font-semibold tracking-wide text-muted-foreground">
            Collections
          </p>
          <div class="grid grid-cols-3 gap-1 lg:grid-cols-1">
            <button
              type="button"
              onclick={() => selectCollection("posts")}
              class={getCollectionNavClass("posts")}
            >
              <span class="flex items-center gap-2 truncate">
                <FileText size={14} class="shrink-0 text-primary" aria-hidden="true" />
                <span>Posts</span>
              </span>
              <span class="hidden font-mono text-[11px] text-muted-foreground lg:inline">12</span>
            </button>
            <button
              type="button"
              onclick={() => selectCollection("docs")}
              class={getCollectionNavClass("docs")}
            >
              <span class="flex items-center gap-2 truncate">
                <FolderOpen size={14} class="shrink-0" aria-hidden="true" />
                <span>Docs</span>
              </span>
              <span class="hidden font-mono text-[11px] text-muted-foreground lg:inline">8</span>
            </button>
            <button
              type="button"
              onclick={() => selectCollection("pages")}
              class={getCollectionNavClass("pages")}
            >
              <span class="flex items-center gap-2 truncate">
                <FileCode size={14} class="shrink-0" aria-hidden="true" />
                <span>Pages</span>
              </span>
              <span class="hidden font-mono text-[11px] text-muted-foreground lg:inline">4</span>
            </button>
          </div>
        </div>

        <!-- Workspace capabilities summary -->
        <div class="hidden space-y-1.5 lg:block">
          <p class="px-2 text-[11px] font-semibold tracking-wide text-muted-foreground">
            Workspace Tools
          </p>
          <ul class="space-y-1 text-xs text-muted-foreground">
            <li class="flex items-center gap-2 rounded-lg px-3 py-1.5">
              <ImageIcon size={14} class="shrink-0" aria-hidden="true" />
              <span>/static/images (.webp)</span>
            </li>
            <li class="flex items-center gap-2 rounded-lg px-3 py-1.5">
              <Mic size={14} class="shrink-0" aria-hidden="true" />
              <span>Voice &amp; Harper</span>
            </li>
            <li class="flex items-center gap-2 rounded-lg px-3 py-1.5">
              <Sparkles size={14} class="shrink-0" aria-hidden="true" />
              <span>Copilot &amp; MCP</span>
            </li>
          </ul>
        </div>
      </div>

      <div class="mt-4 hidden border-t border-border pt-3 lg:block">
        <p class="font-mono text-[11px] text-muted-foreground">
          {currentDoc.folderPath}/{slug}.md
        </p>
      </div>
    </aside>

    <!-- Main Editor Pane -->
    <div class="flex min-w-0 flex-col justify-between">
      <!-- Top Bar -->
      <div
        class="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6"
      >
        <div class="flex min-w-0 items-center gap-2 text-xs">
          <span class="text-muted-foreground">{currentDoc.collectionLabel}</span>
          <span class="text-muted-foreground" aria-hidden="true">/</span>
          <span class="truncate font-semibold text-foreground">
            Editing "{title.trim() || "Untitled entry"}"
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Preview mode"
            class="inline-flex rounded-lg border border-border bg-background p-0.5"
          >
            <button
              type="button"
              role="tab"
              id="preview-tab-editor"
              aria-selected={activeTab === "editor"}
              aria-controls="preview-panel-editor"
              tabindex={activeTab === "editor" ? 0 : -1}
              onclick={() => (activeTab = "editor")}
              onkeydown={handleTabKeydown}
              class="min-h-11 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors {activeTab === 'editor'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'}"
            >
              Editor
            </button>
            <button
              type="button"
              role="tab"
              id="preview-tab-markdown"
              aria-selected={activeTab === "markdown"}
              aria-controls="preview-panel-markdown"
              tabindex={activeTab === "markdown" ? 0 : -1}
              onclick={() => (activeTab = "markdown")}
              onkeydown={handleTabKeydown}
              class="min-h-11 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors {activeTab === 'markdown'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'}"
            >
              Source (.md)
            </button>
          </div>

          <button
            type="button"
            onclick={triggerDemoSave}
            class="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            {#if demoSaved}
              <Check size={14} aria-hidden="true" />
              <span>Preview updated</span>
            {:else}
              <span>Save</span>
            {/if}
          </button>
        </div>
      </div>

      {#if activeTab === "editor"}
        <div
          id="preview-panel-editor"
          role="tabpanel"
          aria-labelledby="preview-tab-editor"
          class="space-y-5 p-4 sm:p-6"
        >
          <!-- Frontmatter fields -->
          <div class="space-y-4">
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <label for="preview-title" class="text-xs font-semibold text-foreground">
                    Title
                  </label>
                  <span class="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                    Required
                  </span>
                </div>
                <input
                  id="preview-title"
                  type="text"
                  bind:value={title}
                  class="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div class="space-y-1.5">
                <label for="preview-author" class="block text-xs font-semibold text-foreground">
                  Author
                </label>
                <input
                  id="preview-author"
                  type="text"
                  bind:value={author}
                  class="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
            </div>

            <div class="space-y-1.5">
              <label for="preview-description" class="block text-xs font-semibold text-foreground">
                Description
              </label>
              <input
                id="preview-description"
                type="text"
                bind:value={description}
                class="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div class="space-y-1.5">
              <span class="block text-xs font-semibold text-foreground">Tags</span>
              <div class="flex flex-wrap gap-2" role="group" aria-label="Post tags">
                {#each AVAILABLE_TAGS as tag (tag)}
                  {const isSelected = $derived(selectedTags.includes(tag))}
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onclick={() => toggleTag(tag)}
                    class="min-h-11 rounded-md border px-3 py-1.5 font-mono text-xs font-medium transition-colors {isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'}"
                  >
                    {tag}
                  </button>
                {/each}
              </div>
            </div>
          </div>

          <!-- Formatting toolbar + editable body -->
          <div class="space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label for="preview-body" class="text-xs font-semibold text-foreground">
                Body
              </label>
              <div
                class="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-0.5"
                role="toolbar"
                aria-label="Markdown formatting"
              >
                <button
                  type="button"
                  aria-label="Insert bold syntax"
                  onclick={() => applyFormat("bold")}
                  class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <Bold size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Insert italic syntax"
                  onclick={() => applyFormat("italic")}
                  class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <Italic size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Insert heading syntax"
                  onclick={() => applyFormat("heading")}
                  class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <Heading2 size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Insert blockquote syntax"
                  onclick={() => applyFormat("quote")}
                  class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <TextQuote size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Insert list item syntax"
                  onclick={() => applyFormat("list")}
                  class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <List size={14} aria-hidden="true" />
                </button>
              </div>
            </div>

            <textarea
              id="preview-body"
              bind:this={textareaEl}
              bind:value={body}
              rows={6}
              class="w-full rounded-lg border border-border bg-background p-3.5 text-sm leading-relaxed text-foreground"
            ></textarea>
          </div>
        </div>
      {:else}
        <div
          id="preview-panel-markdown"
          role="tabpanel"
          aria-labelledby="preview-tab-markdown"
          class="space-y-3 p-4 sm:p-6"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-mono text-xs text-muted-foreground">
              {currentDoc.folderPath}/{slug}.md
            </p>
            <button
              type="button"
              onclick={copyMarkdown}
              class="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
            >
              {#if copyState === "copied"}
                <Check size={14} aria-hidden="true" />
                <span>Copied</span>
              {:else}
                <Copy size={14} aria-hidden="true" />
                <span>Copy Markdown</span>
              {/if}
            </button>
          </div>

          {#if copyState === "failed"}
            <p class="text-xs font-medium text-destructive" role="status">
              Clipboard access is unavailable in this browser. Select the text below to copy.
            </p>
          {/if}

          <pre
            class="max-h-96 overflow-auto rounded-lg border border-border bg-background p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground"
          >{markdownDocument}</pre>
        </div>
      {/if}

      <!-- Workspace Footer -->
      <div
        class="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/25 px-4 py-2.5 text-xs text-muted-foreground sm:px-6"
      >
        <span class="font-mono">
          {wordCount} {wordCount === 1 ? "word" : "words"} · YAML frontmatter
        </span>
        <a
          href="/demo"
          class="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
        >
          Open full TipTap editor
        </a>
      </div>
    </div>
  </div>
</div>
