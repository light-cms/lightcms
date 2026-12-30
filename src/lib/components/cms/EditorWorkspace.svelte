<script lang="ts">
import ArrowLeft from "@lucide/svelte/icons/arrow-left";
import Clock3 from "@lucide/svelte/icons/clock-3";
import CloudCheck from "@lucide/svelte/icons/cloud-check";
import FileCode from "@lucide/svelte/icons/file-code";
import FolderInput from "@lucide/svelte/icons/folder-input";
import GitBranch from "@lucide/svelte/icons/git-branch";
import LoaderCircle from "@lucide/svelte/icons/loader-circle";
import Maximize from "@lucide/svelte/icons/maximize";
import Minimize from "@lucide/svelte/icons/minimize";
import Save from "@lucide/svelte/icons/save";
import Trash2 from "@lucide/svelte/icons/trash-2";
import Type from "@lucide/svelte/icons/type";
import X from "@lucide/svelte/icons/x";

import {
	Button,
	Dialog,
	Input,
	Label,
	Progress,
	Separator,
	Tabs,
	Textarea,
} from "bits-ui";
import { onMount, tick, untrack } from "svelte";
import { toast } from "svelte-sonner";
import FrontmatterEditor from "#lib/components/cms/FrontmatterEditor.svelte";
import {
	DEFAULT_FRONTMATTER_FIELD_LABELS,
	type FrontmatterRow,
	frontmatterRecordToRows,
	frontmatterRowsToRecord,
	getPreviewImageRowValue,
	inferFrontmatterType,
	PREVIEW_IMAGE_KEY,
	type PreviewImageRepoContext,
	upsertFrontmatterImageRow,
} from "#lib/components/cms/frontmatter.types";
import PreviewImageField from "#lib/components/cms/PreviewImageField.svelte";
import SaveStatus from "#lib/components/cms/SaveStatus.svelte";
import { createEditor, Edra } from "#lib/components/edra/shadcn";
import type { EdraEditorProps } from "#lib/components/edra/shadcn/editor";
import { createLightCmsClient } from "#lib/orpc-client";
import { isUnderscoreFile } from "#lib/schemas/entry";
import {
	replaceFilenameInPath,
	resolveSlugFilename,
	validateSlugFilename,
} from "#lib/utils/slug";
import {
	createEditorTools,
	type EditorSaveResult,
	type EditorStateSnapshot,
	type EditorUpdateInput,
	registerWebMcpTools,
	setEditorUnsavedGuard,
} from "#lib/webmcp";
import { goto } from "$app/navigation";

interface EditorFile {
	path: string;
	filename: string;
	sha: string;
	isMarkdown: boolean;
	frontMatter: Record<string, unknown>;
	body: string;
	frontMatterFormat?: "yaml" | "toml";
}

interface Props {
	file: EditorFile;
	title?: string;
	repository: string;
	branch?: string | null;
	previewBranch?: string | null;
	backUrl: string;
	backTitle?: string;

	canDelete?: boolean;
	canMove?: boolean;
	installationId?: number;
	isNew?: boolean;
	reloadOnSave?: boolean;
	getSavedUrl?: (savedPath: string) => string;
	savedMessage?: string;
	callAI?: EdraEditorProps["callAI"];
	onFileUpload?: EdraEditorProps["onFileUpload"];
	requiredFields?: readonly string[];
}

let {
	file,
	title,
	repository,
	branch = null,
	previewBranch = null,
	backUrl,
	backTitle = "Back to folder",
	canDelete = false,
	canMove = false,
	installationId,
	isNew = false,
	reloadOnSave = true,
	getSavedUrl,
	savedMessage = "Saved successfully",
	callAI,
	onFileUpload,
	requiredFields = [],
}: Props = $props();

function parentPath(path: string): string {
	const lastSlashIndex = path.lastIndexOf("/");
	if (lastSlashIndex === -1) {
		return "";
	}
	return path.slice(0, lastSlashIndex);
}

type EditorMode = "rich" | "markdown" | "raw";

let editorMode = $state<EditorMode>(
	untrack(() => {
		if (file.isMarkdown) {
			return "rich";
		}
		return "raw";
	}),
);

let bodyContent = $state(untrack(() => file.body ?? ""));
let rawMarkdown = $state(untrack(() => file.body ?? ""));
let frontmatterRows = $state<FrontmatterRow[]>(
	untrack(() => frontmatterRecordToRows(file.frontMatter)),
);

let deleteDialogOpen = $state(false);
let moveDialogOpen = $state(false);
let destinationFolder = $state(untrack(() => parentPath(file.path)));
let newFilename = $state(untrack(() => file.filename));
let isSaving = $state(false);
let isDeleting = $state(false);
let isMoving = $state(false);
let hasUnsavedChanges = $state(false);
let lastSaved = $state<Date | null>(null);
let contentFullscreen = $state(false);
let syncedPath: string | null = null;

function handleCloseFile(): void {
	if (hasUnsavedChanges) {
		const confirmed = window.confirm(
			"You have unsaved changes. Are you sure you want to close this file?",
		);
		if (!confirmed) {
			return;
		}
	}
	goto(backUrl);
}

const editor = untrack(() =>
	createEditor({
		callAI,
		harper: true,
		onUpdate: () => {
			if (!editor) return;
			const currentMarkdown = editor.getMarkdown();
			bodyContent = currentMarkdown;
			rawMarkdown = currentMarkdown;
			hasUnsavedChanges = true;
		},
		onFileUpload,
	}),
);

$effect(() => {
	if (!editor || syncedPath === file.path) return;

	syncedPath = file.path;
	const initialBody = file.body ?? "";
	bodyContent = initialBody;
	rawMarkdown = initialBody;
	frontmatterRows = frontmatterRecordToRows(file.frontMatter);
	if (file.isMarkdown) {
		editorMode = "rich";
	} else {
		editorMode = "raw";
	}
	destinationFolder = parentPath(file.path);
	newFilename = file.filename;
	deleteDialogOpen = false;
	moveDialogOpen = false;
	isSaving = false;
	isDeleting = false;
	isMoving = false;
	hasUnsavedChanges = false;
	lastSaved = null;

	if (file.isMarkdown) {
		editor.commands.setContent(initialBody, {
			contentType: "markdown",
			emitUpdate: false,
		});
	}
});

function switchToMarkdown() {
	if (!editor) return;
	const currentMarkdown = editor.getMarkdown();
	rawMarkdown = currentMarkdown;
	bodyContent = currentMarkdown;
	editorMode = "markdown";
}

function switchToRich() {
	if (!editor) return;
	bodyContent = rawMarkdown;
	editor.commands.setContent(rawMarkdown, {
		contentType: "markdown",
		emitUpdate: false,
	});
	editorMode = "rich";
}

const displayHeading = $derived.by(() => {
	const fmTitle = frontmatterRows.find((r) => r.key === "title")?.value;
	if (typeof fmTitle === "string" && fmTitle.trim().length > 0) {
		return fmTitle.trim();
	}
	if (title && title.trim().length > 0) {
		return title.trim();
	}
	return file.filename;
});

const fmSlugValue = $derived(
	frontmatterRows.find((r) => r.key.trim().toLowerCase() === "slug")?.value,
);

const activeFilename = $derived.by(() => {
	if (!file.isMarkdown) {
		return file.filename;
	}
	return resolveSlugFilename(fmSlugValue, file.filename);
});

const targetFilePath = $derived.by(() => {
	if (!file.isMarkdown) {
		return file.path;
	}
	return replaceFilenameInPath(file.path, activeFilename);
});

const frontMatterJson = $derived.by(() => {
	if (frontmatterRows.length === 0) {
		return "";
	}
	const obj = frontmatterRowsToRecord(frontmatterRows);
	return JSON.stringify(obj);
});

const previewImageValue = $derived(getPreviewImageRowValue(frontmatterRows));

const previewRepoContext = $derived.by<PreviewImageRepoContext | undefined>(
	() => {
		if (!installationId) {
			return undefined;
		}
		const resolvedBranch = previewBranch?.trim() || branch?.trim() || "";
		if (repository.trim().length === 0 || resolvedBranch.length === 0) {
			return undefined;
		}
		return {
			repository,
			branch: resolvedBranch,
			entryPath: file.path,
		};
	},
);

function handlePreviewImageChange(nextValue: string): void {
	frontmatterRows = upsertFrontmatterImageRow(frontmatterRows, nextValue);
	hasUnsavedChanges = true;
}

const currentContent = $derived.by(() => {
	if (editorMode === "markdown") {
		return rawMarkdown;
	}
	return bodyContent;
});

const wordCount = $derived.by(() => {
	const trimmed = currentContent.trim();
	if (trimmed.length === 0) {
		return 0;
	}
	return trimmed.split(/\s+/).length;
});

const charCount = $derived(currentContent.length);

const readingMinutes = $derived.by(() => {
	if (wordCount === 0) {
		return 0;
	}
	return Math.max(1, Math.round(wordCount / 200));
});

let pendingSaveResolver: ((result: EditorSaveResult) => void) | null = null;

function resolvePendingSave(result: EditorSaveResult): void {
	if (pendingSaveResolver) {
		const resolve = pendingSaveResolver;
		pendingSaveResolver = null;
		resolve(result);
	}
}

function findMissingRequiredFieldMessage(): string | null {
	const skipRequired =
		isUnderscoreFile(file.filename) || isUnderscoreFile(activeFilename);
	if (!file.isMarkdown || skipRequired) {
		return null;
	}
	const record = frontmatterRowsToRecord(frontmatterRows);
	for (const fieldName of requiredFields) {
		const normalized = fieldName.trim().toLowerCase();
		const val = record[fieldName];
		const label = DEFAULT_FRONTMATTER_FIELD_LABELS[normalized] ?? fieldName;

		if (val === undefined || val === null) {
			return `${label} is required.`;
		}
		if (typeof val === "string" && val.trim().length === 0) {
			return `${label} is required.`;
		}
		if (Array.isArray(val) && val.length === 0) {
			return `${label} is required.`;
		}
	}
	return null;
}

function getEditorSnapshot(): EditorStateSnapshot {
	let liveBody = currentContent;
	if (file.isMarkdown && editorMode === "rich" && editor) {
		liveBody = editor.getMarkdown();
	}
	return {
		path: file.path,
		filename: activeFilename,
		repository,
		branch,
		isMarkdown: file.isMarkdown,
		mode: editorMode,
		hasUnsavedChanges,
		wordCount,
		requiredFields,
		frontmatter: file.isMarkdown
			? frontmatterRowsToRecord(frontmatterRows)
			: {},
		body: liveBody,
	};
}

function buildUpdatedRow(
	existing: FrontmatterRow | undefined,
	key: string,
	rawVal: unknown,
): FrontmatterRow {
	const type = inferFrontmatterType(rawVal);
	const rawComplexText =
		type === "complex value" ? JSON.stringify(rawVal, null, 2) : undefined;
	return {
		id: existing?.id ?? crypto.randomUUID(),
		key,
		type,
		value: rawVal,
		rawComplexText,
	};
}

function mergeFrontmatterRows(
	rows: FrontmatterRow[],
	updates: Record<string, unknown>,
): FrontmatterRow[] {
	let nextRows = rows.map((row) => ({ ...row }));
	for (const [key, rawVal] of Object.entries(updates)) {
		const trimmedKey = key.trim();
		if (trimmedKey.length === 0) {
			continue;
		}
		if (trimmedKey.toLowerCase() === PREVIEW_IMAGE_KEY) {
			let nextImageValue = "";
			if (typeof rawVal === "string") {
				nextImageValue = rawVal;
			} else if (typeof rawVal === "number" || typeof rawVal === "boolean") {
				nextImageValue = String(rawVal);
			}
			nextRows = upsertFrontmatterImageRow(nextRows, nextImageValue);
			continue;
		}
		const matchIndex = nextRows.findIndex(
			(row) => row.key.trim().toLowerCase() === trimmedKey.toLowerCase(),
		);
		if (matchIndex >= 0) {
			nextRows[matchIndex] = buildUpdatedRow(
				nextRows[matchIndex],
				trimmedKey,
				rawVal,
			);
		} else {
			nextRows.push(buildUpdatedRow(undefined, trimmedKey, rawVal));
		}
	}
	return nextRows;
}

async function applyWebMcpEditorUpdate(
	update: EditorUpdateInput,
): Promise<EditorStateSnapshot> {
	if (update.frontmatter && file.isMarkdown) {
		frontmatterRows = mergeFrontmatterRows(frontmatterRows, update.frontmatter);
		hasUnsavedChanges = true;
	}

	if (update.mode === "markdown" && editorMode !== "markdown") {
		switchToMarkdown();
	} else if (update.mode === "rich" && editorMode !== "rich") {
		switchToRich();
	}

	let nextBody: string | undefined;
	if (update.body !== undefined) {
		nextBody = update.body;
	} else if (update.appendBody !== undefined) {
		const baseBody = getEditorSnapshot().body;
		const separator =
			baseBody.length > 0 &&
			!baseBody.endsWith("\n") &&
			!update.appendBody.startsWith("\n")
				? "\n"
				: "";
		nextBody = `${baseBody}${separator}${update.appendBody}`;
	}

	if (nextBody !== undefined) {
		rawMarkdown = nextBody;
		bodyContent = nextBody;
		if (file.isMarkdown && editorMode === "rich" && editor) {
			editor.commands.setContent(nextBody, {
				contentType: "markdown",
				emitUpdate: false,
			});
		}
		hasUnsavedChanges = true;
	}

	await tick();
	return getEditorSnapshot();
}

async function handleSave(): Promise<void> {
	if (isSaving) {
		return;
	}
	const missingFieldError = findMissingRequiredFieldMessage();
	if (missingFieldError) {
		toast.error(missingFieldError);
		resolvePendingSave({ ok: false, error: missingFieldError });
		return;
	}
	if (file.isMarkdown) {
		const slugError = validateSlugFilename(fmSlugValue);
		if (slugError) {
			toast.error(slugError);
			resolvePendingSave({ ok: false, error: slugError });
			return;
		}
	}
	if (!installationId && reloadOnSave) {
		const errorMessage = "Repository selection is unavailable.";
		toast.error(errorMessage);
		resolvePendingSave({ ok: false, error: errorMessage });
		return;
	}

	let contentToSave = bodyContent;
	if (editor && editorMode === "rich") {
		contentToSave = editor.getMarkdown();
		bodyContent = contentToSave;
	} else if (editorMode === "markdown") {
		contentToSave = rawMarkdown;
		bodyContent = rawMarkdown;
	}

	isSaving = true;
	try {
		let savedPath = targetFilePath;
		if (installationId) {
			const client = createLightCmsClient();
			const requestFilePath = isNew ? targetFilePath : file.path;
			const shouldRename = !isNew && targetFilePath !== file.path;
			const saveResult = await client.cms.saveFile({
				installationId,
				repository,
				branch: branch ?? undefined,
				filePath: requestFilePath,
				...(shouldRename ? { targetPath: targetFilePath } : {}),
				...(isNew ? { createOnly: true } : {}),
				content: contentToSave,
				frontMatter: frontMatterJson,
				frontMatterFormat: file.frontMatterFormat ?? "yaml",
			});
			if (saveResult?.path) {
				savedPath = saveResult.path;
			}
		}
		hasUnsavedChanges = false;
		lastSaved = new Date();
		toast.success(savedMessage);
		resolvePendingSave({ ok: true });
		if (reloadOnSave) {
			const nextUrl =
				getSavedUrl !== undefined
					? getSavedUrl(savedPath)
					: `${window.location.pathname}${window.location.search}${window.location.hash}`;
			await goto(nextUrl, {
				refreshAll: true,
				replace: true,
			});
		}
	} catch (cause) {
		const errorMessage =
			cause instanceof Error ? cause.message : "Save failed.";
		toast.error(errorMessage);
		resolvePendingSave({ ok: false, error: errorMessage });
	} finally {
		isSaving = false;
	}
}

async function handleDelete(event: SubmitEvent): Promise<void> {
	event.preventDefault();
	if (isDeleting || isSaving || isMoving) {
		return;
	}
	if (!installationId) {
		toast.error("Repository selection is unavailable.");
		return;
	}

	isDeleting = true;
	try {
		const client = createLightCmsClient();
		await client.cms.removeFile({
			installationId,
			repository,
			branch: branch ?? undefined,
			filePath: file.path,
		});
		hasUnsavedChanges = false;
		deleteDialogOpen = false;
		toast.success("File deleted.");
		await goto(backUrl, { refreshAll: true, replace: true });
	} catch (cause) {
		toast.error(
			cause instanceof Error ? cause.message : "Failed to delete file.",
		);
	} finally {
		isDeleting = false;
	}
}

function resolveMoveDestinationPath(): { path?: string; error?: string } {
	const trimmedFilename = newFilename.trim();
	if (trimmedFilename.length === 0) {
		return { error: "Filename is required." };
	}
	const filenameError = validateSlugFilename(trimmedFilename);
	if (filenameError) {
		return { error: filenameError.replace(/^Slug/, "Filename") };
	}

	const rawSegments = destinationFolder
		.trim()
		.replace(/^\/+|\/+$/g, "")
		.split("/")
		.map((segment) => segment.trim())
		.filter((segment) => segment.length > 0 && segment !== ".");
	if (rawSegments.some((segment) => segment === "..")) {
		return { error: "Destination folder cannot contain '..' segments." };
	}
	if (rawSegments.some((segment) => segment.startsWith("."))) {
		return { error: "Destination folder segments cannot start with '.'." };
	}

	const normalizedFolder = rawSegments.join("/");
	const destinationPath = normalizedFolder
		? `${normalizedFolder}/${trimmedFilename}`
		: trimmedFilename;

	if (destinationPath === file.path) {
		return { error: "Destination path is identical to current path." };
	}

	return { path: destinationPath };
}

async function handleMove(event: SubmitEvent): Promise<void> {
	event.preventDefault();
	if (isMoving || isSaving || isDeleting) {
		return;
	}
	if (!installationId) {
		toast.error("Repository selection is unavailable.");
		return;
	}

	const resolved = resolveMoveDestinationPath();
	if (!resolved.path) {
		toast.error(resolved.error ?? "Invalid destination path.");
		return;
	}
	const destinationPath = resolved.path;

	isMoving = true;
	try {
		const client = createLightCmsClient();
		await client.cms.moveFile({
			installationId,
			repository,
			branch: branch ?? undefined,
			fromPath: file.path,
			toPath: destinationPath,
		});
		hasUnsavedChanges = false;
		moveDialogOpen = false;
		toast.success("File moved.");
		const nextUrl =
			getSavedUrl !== undefined
				? getSavedUrl(destinationPath)
				: `${window.location.pathname}${window.location.search}${window.location.hash}`;
		await goto(nextUrl, { refreshAll: true, replace: true });
	} catch (cause) {
		toast.error(
			cause instanceof Error ? cause.message : "Failed to move file.",
		);
	} finally {
		isMoving = false;
	}
}

function handleGlobalKeydown(e: KeyboardEvent) {
	if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
		e.preventDefault();
		void handleSave();
	}
}

$effect(() => {
	if (!contentFullscreen) return;
	document.body.style.overflow = "hidden";
	const guard = (e: KeyboardEvent) => {
		if (e.key === "Escape" && !e.defaultPrevented) {
			contentFullscreen = false;
			if (editorMode === "rich" && editor) {
				editor.commands.focus("end");
			} else if (editorMode === "markdown" || editorMode === "raw") {
				const markdownEditor = document.getElementById(
					"workspace-markdown-editor",
				) as HTMLTextAreaElement | null;
				markdownEditor?.focus();
			}
		}
	};
	window.addEventListener("keydown", guard);
	return () => {
		document.body.style.overflow = "";
		window.removeEventListener("keydown", guard);
	};
});

$effect(() => {
	if (!contentFullscreen) return;
	if (editorMode === "rich" && editor) {
		const frame = requestAnimationFrame(() => editor.commands.focus("end"));
		return () => cancelAnimationFrame(frame);
	}
	if (editorMode === "markdown" || editorMode === "raw") {
		const frame = requestAnimationFrame(() => {
			const markdownEditor = document.getElementById(
				"workspace-markdown-editor",
			) as HTMLTextAreaElement | null;
			markdownEditor?.focus();
		});
		return () => cancelAnimationFrame(frame);
	}
});

onMount(() => {
	const guard = (e: BeforeUnloadEvent) => {
		if (hasUnsavedChanges) {
			e.preventDefault();
		}
	};
	window.addEventListener("beforeunload", guard);

	const clearUnsavedGuard = setEditorUnsavedGuard(() => hasUnsavedChanges);
	const unregisterEditorTools = registerWebMcpTools(
		createEditorTools({
			isDemo: !reloadOnSave,
			canDraftWithAi: () => typeof callAI === "function",
			getSnapshot: getEditorSnapshot,
			applyUpdate: applyWebMcpEditorUpdate,
			generateDraft: async (prompt, insertMode) => {
				if (!callAI) {
					throw new Error("AI content generation is not configured.");
				}
				let generated = "";
				let aiError: Error | null = null;
				await callAI(
					prompt,
					(chunk) => {
						generated += chunk;
					},
					(err) => {
						aiError = err;
					},
				);
				if (aiError) {
					throw aiError;
				}
				const snapshot = await applyWebMcpEditorUpdate(
					insertMode === "replace"
						? { body: generated }
						: { appendBody: generated },
				);
				return {
					addedChars: generated.length,
					snapshot,
				};
			},
			saveEntry: async () => {
				if (isSaving) {
					return { ok: false, error: "A save is already in progress." };
				}
				const missingFieldError = findMissingRequiredFieldMessage();
				if (missingFieldError) {
					return { ok: false, error: missingFieldError };
				}
				return await new Promise<EditorSaveResult>((resolve) => {
					pendingSaveResolver = resolve;
					void handleSave();
				});
			},
		}),
	);

	return () => {
		window.removeEventListener("beforeunload", guard);
		clearUnsavedGuard();
		unregisterEditorTools();
		resolvePendingSave({
			ok: false,
			error: "Editor unmounted before save completed.",
		});
	};
});
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<div class="space-y-6">
  <header
    class="flex flex-col gap-4 border-b border-surface-200-800 pb-5 md:flex-row md:items-center md:justify-between"
  >
    <div class="flex items-center gap-3">
      <Button.Root
        type="button"
        onclick={handleCloseFile}
        class="btn-icon preset-outlined-surface-200-800 hover:preset-tonal"
        title={backTitle}
      >
        <ArrowLeft size={16} />
      </Button.Root>
      <div class="space-y-1">
        <div class="flex items-center gap-2 text-xs text-surface-700-300">
          <span class="font-mono">{repository}</span>
          <span>&middot;</span>
          <span class="inline-flex items-center gap-1 font-mono">
            <GitBranch size={12} class="text-primary-600-400" />
            {#if branch}
              {branch}
            {:else}
              default
            {/if}
          </span>
        </div>
        <h1 class="text-xl font-black text-surface-950-50 sm:text-2xl flex items-center gap-2">
          {displayHeading}
          <span class="badge preset-tonal font-mono font-normal">
            {file.path}
          </span>
        </h1>
      </div>
    </div>
    <div class="flex items-center gap-2.5">
      <SaveStatus saving={isSaving} {hasUnsavedChanges} {lastSaved} />

      {#if canMove && installationId}
        <Button.Root
          type="button"
          class="btn-icon hover:preset-tonal"
          title="Move or rename file"
          onclick={() => (moveDialogOpen = true)}
        >
          <FolderInput size={16} />
        </Button.Root>
      {/if}

      {#if canDelete && installationId}
        <Button.Root
          type="button"
          class="btn-icon hover:preset-tonal-error text-error-500"
          title="Delete file"
          onclick={() => (deleteDialogOpen = true)}
        >
          <Trash2 size={16} />
        </Button.Root>
      {/if}

      <Button.Root
        type="button"
        onclick={() => void handleSave()}
        class="btn btn-sm preset-filled gap-1.5 font-semibold"
        disabled={isSaving}
      >
        {#if isSaving}
          <Progress.Root
            value={null}
            aria-label="Saving"
            class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          />
          Saving...
        {:else}
          <Save size={14} /> Save
        {/if}
      </Button.Root>
    </div>
  </header>

  <div
    class="flex items-center justify-between border-b border-surface-200-800 bg-surface-200-800/40 px-3 pt-2 rounded-t-xl"
  >
    <div
      class="flex items-center gap-2 rounded-t-lg border-t border-x border-surface-200-800 bg-surface-100-900 px-3.5 py-1.5 text-xs font-medium text-surface-950-50 shadow-2xs"
    >
      <FileCode size={14} class="text-primary-600-400 shrink-0" />
      <span class="font-mono text-xs font-semibold">{activeFilename}</span>
      <Button.Root
        type="button"
        class="ml-1 rounded p-0.5 text-surface-700-300 hover:preset-tonal hover:text-surface-950-50 transition-colors"
        onclick={handleCloseFile}
        title={backTitle}
        aria-label="Close file"
      >
        <X size={13} />
      </Button.Root>
    </div>

    <div class="hidden sm:flex items-center gap-2 pb-1 font-mono text-[11px] text-surface-700-300">
      {file.path}
    </div>
  </div>

  {#if file.isMarkdown}
    <div class="card preset-outlined-surface-200-800 space-y-5 p-4 sm:p-5 shadow-2xs">
      <PreviewImageField
        value={previewImageValue}
        onChange={handlePreviewImageChange}
        {onFileUpload}
        repoContext={previewRepoContext}
      />
      <Separator.Root class="hr" decorative />
      <FrontmatterEditor
        bind:rows={frontmatterRows}
        hiddenKeys={[PREVIEW_IMAGE_KEY]}
        onchange={() => (hasUnsavedChanges = true)}
      />
    </div>
  {/if}

  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div class="flex flex-wrap items-center gap-3">
        <h3 class="text-lg font-medium">Content</h3>
        {#if file.isMarkdown}
          <Tabs.Root
            value={editorMode}
            onValueChange={(value) => {
              if (value === "rich" && editorMode !== "rich") {
                switchToRich();
              } else if (value === "markdown" && editorMode !== "markdown") {
                switchToMarkdown();
              }
            }}
            aria-label="Editor mode"
            class="inline-flex gap-1 rounded-lg border border-surface-200-800 bg-surface-50-950 p-1"
          >
            <Tabs.List class="flex gap-1">
              <Tabs.Trigger
                value="rich"
                class="btn-sm min-h-10 px-2.5 data-[state=active]:preset-filled-primary-500"
              >
                <span class="inline-flex items-center gap-1.5">
                  <Type class="h-4 w-4" />
                  <span class="hidden sm:inline">Rich Text</span>
                </span>
              </Tabs.Trigger>
              <Tabs.Trigger
                value="markdown"
                class="btn-sm min-h-10 px-2.5 data-[state=active]:preset-filled-primary-500"
              >
                <span class="inline-flex items-center gap-1.5">
                  <FileCode class="h-4 w-4" />
                  <span class="hidden sm:inline">Markdown</span>
                </span>
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
        {/if}
      </div>

      <Button.Root
        type="button"
        class="btn btn-sm hover:preset-tonal gap-1.5 shrink-0"
        onclick={() => (contentFullscreen = true)}
        aria-expanded={contentFullscreen}
        aria-controls="editor-pane"
      >
        <Maximize class="h-4 w-4" />
        Fullscreen
      </Button.Root>
    </div>

    <Separator.Root class="hr" decorative />
    <div
      id="editor-pane"
      class={[
        "card preset-outlined-surface-200-800 bg-surface-100-900 rounded-2xl shadow-xs overflow-hidden",
        contentFullscreen
          ? "fixed inset-0 z-50 bg-surface-50-950 flex flex-col h-dvh rounded-none border-0 animate-in fade-in-0 zoom-in-95 duration-200"
          : "",
      ]}
    >
      {#if contentFullscreen}
        <div
          class="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-surface-200-800 bg-surface-50-950/95 px-4 py-3 sm:px-6 backdrop-blur supports-backdrop-filter:bg-surface-50-950/60"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <span class="truncate font-bold text-surface-950-50">
              {displayHeading}
            </span>
            <span class="hidden font-mono text-xs text-surface-700-300 sm:inline">
              {file.path}
            </span>
          </div>

          <div class="flex items-center gap-3 text-xs font-medium text-surface-700-300">
            <span class="flex items-center gap-1.5">
              <Type size={13} class="text-primary-500" />
              <span>
                {wordCount}
                {#if wordCount === 1}word{:else}words{/if}
              </span>
            </span>
            <span class="hidden items-center gap-1.5 sm:flex">
              <Clock3 size={13} class="text-primary-500" />
              <span>
                {#if readingMinutes === 0}
                  –
                {:else}
                  {readingMinutes} min read
                {/if}
              </span>
            </span>
          </div>

          <div class="ml-auto flex min-w-0 items-center gap-2">
            <SaveStatus saving={isSaving} {hasUnsavedChanges} {lastSaved} />

            <Button.Root
              type="button"
              onclick={() => void handleSave()}
              class="btn btn-sm preset-filled gap-1.5"
              disabled={isSaving}
            >
              <Save class="h-4 w-4" />
              <span class="hidden sm:inline">
                {#if isSaving}Saving...{:else}Save{/if}
              </span>
              <kbd class="kbd hidden sm:inline">⌘S</kbd>
            </Button.Root>
            <Button.Root
              type="button"
              class="btn btn-sm hover:preset-tonal gap-1.5"
              onclick={() => (contentFullscreen = false)}
            >
              <Minimize class="h-4 w-4" />
              <span class="hidden sm:inline">Exit</span>
              <kbd class="kbd hidden sm:inline">Esc</kbd>
            </Button.Root>
          </div>
        </div>
      {/if}

      <div class="flex min-h-0 flex-1 flex-col">
        {#if file.isMarkdown && editorMode === "rich" && editor}
          <Edra {editor}>
            {#if callAI}
              <Edra.UseAI />
            {/if}
            <Edra.Harper />
            <Edra.Toolbar
              class="shrink-0 scrollbar-none overflow-x-scroll border-b border-surface-200-800 p-1.5 {contentFullscreen
                ? 'bg-surface-200-800/40 py-3 px-4 sm:px-6 justify-center h-max w-full'
                : 'max-w-full!'}"
            />
            <Edra.BubbleMenu />
            {#if contentFullscreen}
              <Edra.ToC />
            {/if}
            <Edra.Content
              class="*:outline-none cursor-auto overflow-y-scroll {contentFullscreen
                ? 'flex-1 min-h-0 w-full max-w-3xl mx-auto px-4 py-12 sm:px-6 sm:py-16'
                : 'min-h-100 h-137.5 px-4 py-4 sm:px-8'}"
            />
            <Edra.DragHandle />
          </Edra>
        {:else if file.isMarkdown && editorMode === "markdown"}
          <Textarea.Root
            id="workspace-markdown-editor"
            class="textarea font-mono text-sm flex-1 min-h-0 w-full resize-none rounded-none border-0 ring-0! px-4 py-4 sm:px-8 {contentFullscreen
              ? 'max-w-3xl mx-auto w-full'
              : 'min-h-110 h-137.5'}"
            value={rawMarkdown}
            oninput={(e) => {
              rawMarkdown = (e.currentTarget as HTMLTextAreaElement).value;
              bodyContent = rawMarkdown;
              hasUnsavedChanges = true;
            }}
            placeholder="Write markdown..."
          />
        {:else}
          <Textarea.Root
            id="workspace-markdown-editor"
            class="textarea font-mono text-sm flex-1 min-h-0 w-full resize-none rounded-none border-0 ring-0! px-4 py-4 sm:px-8 {contentFullscreen
              ? 'max-w-3xl mx-auto w-full'
              : 'min-h-110 h-137.5'}"
            value={bodyContent}
            oninput={(e) => {
              bodyContent = (e.currentTarget as HTMLTextAreaElement).value;
              hasUnsavedChanges = true;
            }}
            placeholder="File content..."
          />
        {/if}
      </div>

      {#if contentFullscreen}
        <div
          class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-surface-200-800 bg-surface-50-950/95 px-4 py-2.5 text-xs text-surface-700-300 sm:px-6 backdrop-blur supports-backdrop-filter:bg-surface-50-950/60"
        >
          <div class="flex items-center gap-4">
            <span>
              <span class="font-semibold text-surface-950-50">{charCount}</span> characters
            </span>
            <span class="hidden sm:inline">
              <span class="font-semibold text-surface-950-50">{wordCount}</span> words
            </span>
          </div>
          <div class="flex items-center gap-1.5 font-mono">
            <CloudCheck size={13} class="text-success-500" />
            <span>
              {#if isSaving}
                Saving to repository…
              {:else if hasUnsavedChanges}
                Draft — not saved
              {:else}
                Synced to repository
              {/if}
            </span>
          </div>
        </div>
      {/if}
    </div>
    <div
      class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-surface-200-800 pt-4"
    >
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button.Root
          class="btn preset-outlined-surface-200-800"
          type="button"
          onclick={handleCloseFile}
        >
          Cancel
        </Button.Root>
        <span class="text-xs opacity-75">
          Stored at <code class="font-mono break-all">{file.path}</code>
          {#if file.sha}
            &middot;
            <span class="font-mono text-[11px] opacity-60">SHA: {file.sha.slice(0, 7)}</span>
          {/if}
        </span>
      </div>

      <div class="flex items-center gap-2 justify-end">
        <Button.Root
          type="button"
          onclick={() => void handleSave()}
          class="btn preset-filled gap-2"
          disabled={isSaving}
        >
          {#if isSaving}
            <LoaderCircle size={16} class="animate-spin" />
            <span>Saving...</span>
          {:else}
            <Save size={16} />
            <span>Save entry</span>
          {/if}
        </Button.Root>
      </div>
    </div>
  </div>
</div>

{#if canDelete && installationId}
  <Dialog.Root bind:open={deleteDialogOpen}>
    <Dialog.Portal>
      <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
      <Dialog.Content
        class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-xl"
      >
        <form onsubmit={handleDelete} class="space-y-4">
          <header class="flex items-start justify-between gap-4">
            <div class="space-y-1">
              <Dialog.Title class="text-lg font-bold">Delete File</Dialog.Title>
              <Dialog.Description class="text-sm opacity-75">
                Are you sure you want to delete
                <span class="font-mono font-bold text-surface-950-50">{activeFilename}</span>? This
                will commit the deletion to the repository.
              </Dialog.Description>
            </div>
            <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
              <X class="size-4" />
            </Dialog.Close>
          </header>
          <footer class="flex justify-end gap-2 pt-2">
            <Button.Root
              type="button"
              class="btn preset-outlined-surface-200-800"
              disabled={isDeleting}
              onclick={() => (deleteDialogOpen = false)}
            >
              Cancel
            </Button.Root>
            <Button.Root type="submit" class="btn preset-filled-error-500" disabled={isDeleting}>
              {#if isDeleting}
                Deleting...
              {:else}
                Confirm Delete
              {/if}
            </Button.Root>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{/if}
{#if canMove && installationId}
  <Dialog.Root bind:open={moveDialogOpen}>
    <Dialog.Portal>
      <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
      <Dialog.Content
        class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-xl"
      >
        <form onsubmit={handleMove} class="space-y-4">
          <header class="flex items-start justify-between gap-4">
            <div class="space-y-1">
              <Dialog.Title class="text-lg font-bold">Move or Rename File</Dialog.Title>
              <Dialog.Description class="text-sm opacity-75">
                Change the folder location or filename for this file.
              </Dialog.Description>
            </div>
            <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
              <X class="size-4" />
            </Dialog.Close>
          </header>
          <div class="space-y-3 py-2">
            <div class="card preset-tonal p-3 text-xs space-y-1">
              <div class="opacity-70">Current path:</div>
              <div class="font-mono font-semibold truncate">
                {file.path}
              </div>
            </div>

            <Label.Root class="label" for="destination-folder">
              <span class="label-text">Destination Folder</span>
              <Input.Root
                id="destination-folder"
                name="destinationFolder"
                class="input"
                bind:value={destinationFolder}
                placeholder="Leave blank for root, or specify folder"
                autocomplete="off"
              />
            </Label.Root>

            <Label.Root class="label" for="new-filename">
              <span class="label-text">Filename</span>
              <Input.Root
                id="new-filename"
                name="newFilename"
                class="input"
                bind:value={newFilename}
                required
                autocomplete="off"
              />
            </Label.Root>
          </div>

          <footer class="flex justify-end gap-2 pt-2">
            <Button.Root
              type="button"
              class="btn preset-outlined-surface-200-800"
              disabled={isMoving}
              onclick={() => (moveDialogOpen = false)}
            >
              Cancel
            </Button.Root>
            <Button.Root type="submit" class="btn preset-filled" disabled={isMoving}>
              {#if isMoving}
                Moving...
              {:else}
                Move File
              {/if}
            </Button.Root>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{/if}
