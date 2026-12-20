<script lang="ts">
import Bold from "@lucide/svelte/icons/bold";
import Check from "@lucide/svelte/icons/check";
import Copy from "@lucide/svelte/icons/copy";
import GitBranch from "@lucide/svelte/icons/git-branch";
import Heading2 from "@lucide/svelte/icons/heading-2";
import Italic from "@lucide/svelte/icons/italic";
import List from "@lucide/svelte/icons/list";
import TextQuote from "@lucide/svelte/icons/text-quote";
import { tick } from "svelte";

type PreviewTab = "editor" | "markdown";
type FormatKind = "bold" | "italic" | "heading" | "quote" | "list";

const AVAILABLE_TAGS = ["hugo", "astro", "zola", "markdown"] as const;

let activeTab = $state<PreviewTab>("editor");
let title = $state("Hello, LightCMS");
let author = $state("LightCMS Team");
let selectedTags = $state<string[]>(["hugo", "markdown"]);
let body = $state(
	"Edit this sample post or flip to the Markdown tab to inspect the generated file.\n\n> Every save writes clean frontmatter and Markdown straight to your repository.",
);

let copyState = $state<"idle" | "copied" | "failed">("idle");
let textareaEl: HTMLTextAreaElement | undefined = $state();

const slug = $derived(buildSlug(title));
const wordCount = $derived(countWords(body));
const markdownDocument = $derived(
	buildMarkdownDocument(title, author, selectedTags, body),
);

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
	tags: readonly string[],
	postBody: string,
): string {
	const safeTitle = escapeYamlString(postTitle.trim() || "Untitled post");
	const safeAuthor = escapeYamlString(postAuthor.trim() || "Author");
	const tagLines =
		tags.length > 0 ? tags.map((tag) => `  - ${tag}`).join("\n") : "  - post";

	return [
		"---",
		`title: "${safeTitle}"`,
		`author: "${safeAuthor}"`,
		"tags:",
		tagLines,
		"---",
		"",
		postBody.trim(),
	].join("\n");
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
</script>

<div
  class="min-w-0 overflow-hidden rounded-xl border border-input bg-card text-card-foreground shadow-sm"
>
  <!-- Workspace Header -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-3 py-2.5 sm:px-4"
  >
    <div class="flex min-w-0 items-center gap-2 font-mono text-xs text-foreground">
      <GitBranch size={14} class="shrink-0 text-primary" aria-hidden="true" />
      <span class="truncate">content/posts/{slug}.md</span>
    </div>

    <div
      role="tablist"
      aria-label="Preview mode"
      class="inline-flex rounded-lg border border-input bg-background p-0.5"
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
          : 'text-foreground hover:bg-accent hover:text-accent-foreground'}"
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
          : 'text-foreground hover:bg-accent hover:text-accent-foreground'}"
      >
        Markdown (.md)
      </button>
    </div>
  </div>

  {#if activeTab === "editor"}
    <div
      id="preview-panel-editor"
      role="tabpanel"
      aria-labelledby="preview-tab-editor"
      class="space-y-4 p-4 sm:p-5"
    >
      <!-- Frontmatter fields -->
      <div class="space-y-3 rounded-lg border border-border bg-background/80 p-3.5">
        <p class="font-mono text-xs font-semibold text-primary">Frontmatter (YAML)</p>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="space-y-1">
            <label for="preview-title" class="block text-xs font-medium text-foreground">
              Title
            </label>
            <input
              id="preview-title"
              type="text"
              bind:value={title}
              class="min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
            />
          </div>
          <div class="space-y-1">
            <label for="preview-author" class="block text-xs font-medium text-foreground">
              Author
            </label>
            <input
              id="preview-author"
              type="text"
              bind:value={author}
              class="min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
            />
          </div>
        </div>

        <div class="space-y-1.5">
          <span class="block text-xs font-medium text-foreground">Tags</span>
          <div class="flex flex-wrap gap-2" role="group" aria-label="Post tags">
            {#each AVAILABLE_TAGS as tag (tag)}
              {const isSelected = $derived(selectedTags.includes(tag))}
              <button
                type="button"
                aria-pressed={isSelected}
                onclick={() => toggleTag(tag)}
                class="min-h-11 rounded-md border px-3 py-1.5 font-mono text-xs font-medium transition-colors {isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground'}"
              >
                {tag}
              </button>
            {/each}
          </div>
        </div>
      </div>

      <!-- Formatting toolbar + editable body -->
      <div class="space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label for="preview-body" class="text-xs font-medium text-foreground">
            Post body
          </label>
          <div class="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Markdown formatting">
            <button
              type="button"
              aria-label="Insert bold syntax"
              onclick={() => applyFormat("bold")}
              class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Bold size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Insert italic syntax"
              onclick={() => applyFormat("italic")}
              class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Italic size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Insert heading syntax"
              onclick={() => applyFormat("heading")}
              class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Heading2 size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Insert blockquote syntax"
              onclick={() => applyFormat("quote")}
              class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <TextQuote size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Insert list item syntax"
              onclick={() => applyFormat("list")}
              class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <List size={14} aria-hidden="true" />
            </button>
          </div>
        </div>

        <textarea
          id="preview-body"
          bind:this={textareaEl}
          bind:value={body}
          rows={5}
          class="w-full rounded-lg border border-input bg-background p-3 text-sm leading-relaxed text-foreground"
        ></textarea>
      </div>
    </div>
  {:else}
    <div
      id="preview-panel-markdown"
      role="tabpanel"
      aria-labelledby="preview-tab-markdown"
      class="space-y-3 p-4 sm:p-5"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-xs font-medium text-muted-foreground">
          Generated file ready to commit to Git
        </p>
        <button
          type="button"
          onclick={copyMarkdown}
          class="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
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
        class="max-h-72 overflow-auto rounded-lg border border-border bg-background p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground"
      >{markdownDocument}</pre>
    </div>
  {/if}

  <!-- Workspace Footer -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:px-4"
  >
    <span class="font-mono">{wordCount} {wordCount === 1 ? "word" : "words"}</span>
    <a
      href="/demo"
      class="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
    >
      Open full TipTap editor
    </a>
  </div>
</div>
