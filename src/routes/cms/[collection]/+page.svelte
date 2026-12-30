<script lang="ts">
import ArrowLeft from "@lucide/svelte/icons/arrow-left";
import ChevronRight from "@lucide/svelte/icons/chevron-right";
import File from "@lucide/svelte/icons/file";
import FileText from "@lucide/svelte/icons/file-text";
import Folder from "@lucide/svelte/icons/folder";
import FolderInput from "@lucide/svelte/icons/folder-input";
import FolderOpen from "@lucide/svelte/icons/folder-open";
import FolderPlus from "@lucide/svelte/icons/folder-plus";
import Home from "@lucide/svelte/icons/home";
import LoaderCircle from "@lucide/svelte/icons/loader-circle";
import Plus from "@lucide/svelte/icons/plus";
import Sparkles from "@lucide/svelte/icons/sparkles";
import Trash from "@lucide/svelte/icons/trash";
import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
import XIcon from "@lucide/svelte/icons/x";
import { Button, Dialog, Progress } from "bits-ui";
import { onMount } from "svelte";
import { toast } from "svelte-sonner";
import {
	getFrontmatterPreviewImageValue,
	resolvePreviewImageCandidates,
} from "#lib/components/cms/frontmatter.types";
import { CreateFolderDialog } from "#lib/components/custom";
import { createLightCmsClient } from "#lib/orpc-client";
import { buildEntryUrl, buildFolderUrl, withFolder } from "#lib/utils/cms-url";
import { createCmsTools, registerWebMcpTools } from "#lib/webmcp";
import { goto, refreshAll } from "$app/navigation";
import type { PageData } from "./$types";

let { data }: { data: PageData } = $props();

const collection = $derived(data.collection);
const folders = $derived(data.folders);
const entries = $derived(data.entries);
const query = $derived(data.query);
const selection = $derived(data.selection);
const previewBranch = $derived(data.previewBranch);
const primaryField = $derived(data.primaryField);
const folder = $derived(data.folder ?? "");
let previewAttemptByKey = $state<Record<string, number>>({});

function advancePreviewCandidate(attemptKey: string): void {
	const current = previewAttemptByKey[attemptKey] ?? 0;
	previewAttemptByKey = { ...previewAttemptByKey, [attemptKey]: current + 1 };
}
const segments = $derived(folder ? folder.split("/") : []);
const isRoot = $derived(folder === "");
const currentPath = $derived.by(() => {
	if (isRoot) {
		return collection.path;
	}
	if (collection.path.length > 0) {
		return `${collection.path}/${folder}`;
	}
	return folder;
});

function folderUrl(folderPath: string) {
	return buildFolderUrl(collection.name, query, folderPath);
}

function entryUrl(entry: { slug: string }) {
	return buildEntryUrl(collection.name, query, entry.slug, folder);
}

function newEntryUrl() {
	return buildEntryUrl(collection.name, query, "new", folder);
}

let createFolderOpen = $state(false);
let initializing = $state(false);

function openCreateFolder() {
	createFolderOpen = true;
}

async function handleInitializeStructure() {
	if (initializing) {
		return;
	}
	if (!selection?.installationId || !selection?.repository) {
		toast.error(
			"Missing repository selection. Please re-select your repository.",
		);
		return;
	}
	initializing = true;
	try {
		const client = createLightCmsClient();
		await client.cms.initializeDir({
			installationId: selection.installationId,
			repository: selection.repository,
			branch: selection.branch ?? undefined,
			directoryPath: collection.path,
		});
		toast.success("Initialized collection structure.");
		await refreshAll();
	} catch (cause) {
		toast.error(
			cause instanceof Error
				? cause.message
				: "Failed to initialize collection.",
		);
	} finally {
		initializing = false;
	}
}

async function createFolder(name: string) {
	if (!selection?.installationId || !selection?.repository) {
		throw new Error(
			"Missing repository selection. Please re-select your repository.",
		);
	}
	const client = createLightCmsClient();
	await client.cms.createFolder({
		installationId: selection.installationId,
		repository: selection.repository,
		branch: selection.branch ?? undefined,
		targetPath: currentPath,
		name,
	});
	toast.success(`Created folder "${name}"`);
	await refreshAll();
}
let deleteDialogOpen = $state(false);
let deleteTarget: { name: string; path: string } | null = $state(null);
let deleting = $state(false);
let deleteError: string | null = $state(null);

function openDeleteDialog(entry: { name: string; path: string }) {
	deleteTarget = entry;
	deleteError = null;
	deleteDialogOpen = true;
}

function closeDeleteDialog() {
	deleteDialogOpen = false;
}

async function confirmDeleteFolder() {
	if (!deleteTarget) return;
	if (!selection?.installationId || !selection?.repository) {
		deleteError =
			"Missing repository selection. Please re-select your repository.";
		toast.error(deleteError);
		return;
	}
	const targetPath = deleteTarget.path;
	const targetName = deleteTarget.name;
	deleting = true;
	deleteError = null;
	try {
		const client = createLightCmsClient();
		await client.cms.deleteFolder({
			installationId: selection.installationId,
			repository: selection.repository,
			branch: selection.branch ?? undefined,
			directoryPath: targetPath,
		});
		toast.success(`Deleted folder "${targetName}"`);
		deleteDialogOpen = false;
		deleteTarget = null;
		const currentFolderPath = currentPath;
		if (targetPath && currentFolderPath === targetPath) {
			const parent = folder.split("/").slice(0, -1).join("/");
			const params = withFolder(query, parent);
			await goto(`/cms/${encodeURIComponent(collection.name)}?${params}`, {
				refreshAll: true,
			});
		} else {
			await refreshAll();
		}
	} catch (cause) {
		deleteError = cause instanceof Error ? cause.message : String(cause);
		toast.error(deleteError);
	} finally {
		deleting = false;
	}
}

let moveEntryTarget = $state<{ slug: string; title: string } | null>(null);
let destinationFolder = $state("");
let movingEntry = $state(false);
let moveEntryError = $state("");
let draggedSlug = $state<string | null>(null);
let dropFolderTarget = $state<string | null>(null);

async function submitMoveEntry(event: SubmitEvent) {
	event.preventDefault();
	if (!moveEntryTarget || movingEntry) return;
	if (!selection?.installationId || !selection?.repository) {
		moveEntryError =
			"Missing repository selection. Please re-select your repository.";
		return;
	}
	movingEntry = true;
	moveEntryError = "";
	try {
		const slug = moveEntryTarget.slug;
		const client = createLightCmsClient();
		await client.cms.moveEntry({
			installationId: selection.installationId,
			repository: selection.repository,
			branch: selection.branch ?? undefined,
			collectionName: collection.name,
			slug,
			currentSlug: slug,
			fromFolder: folder,
			toFolder: destinationFolder,
		});
		toast.success(`Moved "${slug}"`);
		moveEntryTarget = null;
		await goto(
			`/cms/${encodeURIComponent(collection.name)}?${withFolder(query, destinationFolder)}`,
			{
				refreshAll: true,
			},
		);
	} catch (cause) {
		moveEntryError = cause instanceof Error ? cause.message : String(cause);
		toast.error(moveEntryError);
	} finally {
		movingEntry = false;
	}
}

function openMoveDialog(
	entry: { slug: string; title?: string },
	prefilledFolder?: string,
) {
	let entryTitle = entry.slug;
	if (entry.title && entry.title.length > 0) {
		entryTitle = entry.title;
	}
	moveEntryTarget = {
		slug: entry.slug,
		title: entryTitle,
	};
	moveEntryError = "";
	if (prefilledFolder !== undefined) {
		destinationFolder = prefilledFolder;
	} else {
		destinationFolder = folder;
	}
}

function handleDragStart(e: DragEvent, entrySlug: string) {
	draggedSlug = entrySlug;
	if (e.dataTransfer) {
		e.dataTransfer.effectAllowed = "move";
		e.dataTransfer.setData("text/plain", entrySlug);
	}
}

function handleDragEnd() {
	draggedSlug = null;
	dropFolderTarget = null;
}

function handleDragOverFolder(e: DragEvent, folderNameOrPath: string) {
	if (!draggedSlug) return;
	e.preventDefault();
	if (e.dataTransfer) {
		e.dataTransfer.dropEffect = "move";
	}
	dropFolderTarget = folderNameOrPath;
}

function handleDragLeaveFolder(folderNameOrPath: string) {
	if (dropFolderTarget === folderNameOrPath) {
		dropFolderTarget = null;
	}
}

function handleDropOnFolder(e: DragEvent, targetFolderName: string) {
	e.preventDefault();
	dropFolderTarget = null;
	if (!draggedSlug) return;
	const slugToMove = draggedSlug;
	draggedSlug = null;
	openMoveDialog({ slug: slugToMove }, targetFolderName);
}

onMount(() => {
	return registerWebMcpTools(
		createCmsTools({
			getState: () => ({
				authenticated: true,
				selection: selection ?? null,
				activeCollection: {
					name: collection.name,
					path: collection.path,
					primaryField,
				},
				currentFolder: folder,
				preloadedFolders: folders,
				preloadedEntries: entries,
			}),
			getClient: () => createLightCmsClient(),
			navigate: async (url) => {
				await goto(url, { refreshAll: true });
			},
			refresh: async () => {
				await refreshAll();
			},
		}),
	);
});
</script>

<svelte:head>
  <title>{collection.label ?? collection.name} | LightCMS</title>
</svelte:head>

<section class="space-y-8">
  <header
    class="flex flex-col gap-6 border-b border-surface-200-800 pb-6 sm:flex-row sm:items-center sm:justify-between"
  >
    <div class="space-y-2">
      <div class="flex items-center gap-2">
        <a
          href={`/cms?${query}`}
          class="btn btn-xs preset-outlined-surface-200-800 bg-surface-100-900 gap-1.5 font-bold hover:preset-tonal"
        >
          <ArrowLeft size={14} /> Dashboard
        </a>
        <a
          href={`/cms/tree/${currentPath}?${query}`}
          class="btn btn-xs preset-outlined-surface-200-800 bg-surface-100-900 gap-1.5 font-bold hover:preset-tonal"
        >
          <FolderOpen size={14} /> Explorer View
        </a>
      </div>
      <div class="space-y-1">
        <h1 class="text-3xl font-black tracking-tight text-surface-950-50">
          {collection.label ?? collection.name}
        </h1>
        <p class="font-mono text-xs text-surface-700-300 flex items-center gap-1">
          <FileText size={12} class="text-primary-500" />
          <span>Path:</span>
          <span class="text-surface-950-50">
            {currentPath}
          </span>
        </p>
      </div>
    </div>

    <div class="flex items-center gap-2 shrink-0">
      {#if !isRoot}
        <Button.Root
          type="button"
          class="btn btn-sm hover:preset-tonal-error gap-2 text-error-500"
          onclick={() =>
            openDeleteDialog({ name: segments[segments.length - 1] ?? folder, path: currentPath })
          }
        >
          <Trash size={16} /> Delete Folder
        </Button.Root>
      {/if}
      <Button.Root
        type="button"
        class="btn btn-sm preset-outlined-surface-200-800 gap-2 hover:preset-tonal"
        onclick={openCreateFolder}
      >
        <FolderPlus size={16} /> New Folder
      </Button.Root>
      <a href={newEntryUrl()} class="btn btn-sm preset-filled gap-2 font-bold shadow-xs">
        <Plus size={16} /> New Entry
      </a>
    </div>
  </header>

  <!-- Breadcrumb -->
  <nav aria-label="Breadcrumb" class="flex items-center gap-1 text-xs font-semibold">
    <a
      href={folderUrl("")}
      class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-surface-700-300 transition-colors hover:preset-tonal hover:text-surface-950-50 {dropFolderTarget ===
      '__root__'
        ? 'preset-tonal-primary ring-2 ring-primary-500/40'
        : ''}"
      aria-current={isRoot ? "page" : undefined}
      ondragover={(e) => handleDragOverFolder(e, "__root__")}
      ondragleave={() => handleDragLeaveFolder("__root__")}
      ondrop={(e) => handleDropOnFolder(e, "")}
    >
      <Home size={13} />
      <span class="font-mono">{collection.path}</span>
    </a>
    {#each segments as segment, index (segment)}
      <ChevronRight size={13} class="opacity-50" />
      {#if index === segments.length - 1}
        <span class="inline-flex items-center gap-1 rounded-md px-2 py-1 preset-tonal-primary">
          <FolderOpen size={13} />
          <span class="font-mono">{segment}</span>
        </span>
      {:else}
        {const targetCrumbFolder = $derived(segments.slice(0, index + 1).join("/"))}
        <a
          href={folderUrl(targetCrumbFolder)}
          class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-surface-700-300 transition-colors hover:preset-tonal hover:text-surface-950-50 {dropFolderTarget ===
          targetCrumbFolder
            ? 'preset-tonal-primary ring-2 ring-primary-500/40'
            : ''}"
          ondragover={(e) => handleDragOverFolder(e, targetCrumbFolder)}
          ondragleave={() => handleDragLeaveFolder(targetCrumbFolder)}
          ondrop={(e) => handleDropOnFolder(e, targetCrumbFolder)}
        >
          <span class="font-mono">{segment}</span>
        </a>
      {/if}
    {/each}
  </nav>

  {#if deleteError}
    <div
      class="card preset-tonal-error border border-error-300-700 px-4 py-3 text-xs font-semibold flex items-center gap-2"
    >
      <TriangleAlert size={14} />
      <span>{deleteError}</span>
    </div>
  {/if}

  {#if folders.length === 0 && entries.length === 0}
    <div
      class="card border border-dashed border-surface-300-700 bg-surface-100-900/50 rounded-2xl flex flex-col items-center justify-center p-12 text-center max-w-2xl mx-auto shadow-xs"
    >
      <div class="grid size-14 place-items-center rounded-2xl preset-tonal-primary shadow-inner">
        <LoaderCircle size={26} />
      </div>
      <h3 class="mt-5 text-xl font-bold text-surface-950-50">
        {isRoot ? `Setup ${collection.label ?? collection.name}` : "This folder is empty"}
      </h3>
      <p class="mt-2 max-w-md text-sm text-surface-700-300 leading-relaxed">
        {isRoot
          ? `Start your workspace on GitHub by initializing the ${collection.path}/ directory, organizing folders, or creating your first entry.`
          : "Create a subfolder to organize your posts, or start writing an entry."}
      </p>
      <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
        {#if isRoot}
          <Button.Root
            type="button"
            class="btn btn-sm preset-outlined-surface-200-800 gap-2 text-xs font-semibold hover:preset-tonal"
            disabled={initializing}
            onclick={() => void handleInitializeStructure()}
          >
            <Sparkles size={14} class="text-primary-500" />
            {#if initializing}
              Initializing...
            {:else}
              Initialize Structure
            {/if}
          </Button.Root>
        {/if}
        <Button.Root
          type="button"
          class="btn btn-sm preset-outlined-surface-200-800 gap-2 text-xs font-semibold hover:preset-tonal"
          onclick={openCreateFolder}
        >
          <FolderPlus size={14} /> New Folder
        </Button.Root>
        <a href={newEntryUrl()} class="btn btn-sm preset-filled gap-2 text-xs font-bold shadow-xs">
          <Plus size={14} /> Create entry
        </a>
      </div>
    </div>
  {:else}
    <!-- Folders -->
    {#if folders.length > 0}
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {#each folders as folderEntry}
          {const targetChildFolder = $derived(
            folder ? `${folder}/${folderEntry.name}` : folderEntry.name,
          )}
          <span
            role="group"
            class="card preset-outlined-surface-200-800 bg-surface-100-900 group relative rounded-2xl p-5 flex items-center gap-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:border-primary-500/40 {dropFolderTarget ===
            targetChildFolder
              ? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset'
              : ''}"
            aria-label={`Folder ${folderEntry.name}`}
            ondragover={(e) => handleDragOverFolder(e, targetChildFolder)}
            ondragleave={() => handleDragLeaveFolder(targetChildFolder)}
            ondrop={(e) => handleDropOnFolder(e, targetChildFolder)}
          >
            <a
              href={folderUrl(targetChildFolder)}
              class="flex items-center gap-4 min-w-0 flex-1"
              aria-label={`Open folder ${folderEntry.name}`}
            >
              <div
                class="grid size-11 shrink-0 place-items-center rounded-xl preset-tonal-primary transition-all duration-300 group-hover:preset-filled-primary-500"
              >
                <Folder size={20} />
              </div>
              <div class="min-w-0 flex-1">
                <h3
                  class="text-sm font-extrabold text-surface-950-50 truncate group-hover:text-primary-600-400 transition-colors"
                >
                  {folderEntry.name}
                </h3>
                <p class="mt-0.5 font-mono text-[10px] text-surface-700-300 truncate">
                  {folderEntry.path}
                </p>
              </div>
            </a>
            <div class="flex items-center gap-1 shrink-0">
              <Button.Root
                type="button"
                class="btn-icon btn-icon-sm hover:preset-tonal-error text-error-500 opacity-70 hover:opacity-100"
                onclick={() => openDeleteDialog(folderEntry)}
                aria-label={`Delete folder ${folderEntry.name}`}
              >
                <Trash size={14} />
              </Button.Root>
              <ChevronRight
                size={16}
                class="shrink-0 text-surface-700-300 transition-all group-hover:text-primary-500 group-hover:translate-x-0.5 pointer-events-none"
              />
            </div>
          </span>
        {/each}
      </div>
    {/if}

    <!-- Entries -->
    {#if entries.length > 0}
      <div class="flex items-center gap-2">
        <File size={13} class="text-surface-700-300" />
        <span class="text-xs font-bold uppercase tracking-wider text-surface-700-300">
          {entries.length} {entries.length === 1 ? "entry" : "entries"}
        </span>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {#each entries as entry}
          {const entryImageValue = $derived(getFrontmatterPreviewImageValue(entry.frontMatter))}
          {const entryPreviewCandidates = $derived(
            resolvePreviewImageCandidates(entryImageValue, {
              repository: selection.repository,
              branch: previewBranch,
              entryPath: entry.path,
            }),
          )}
          {const previewAttemptKey = $derived(`${entry.slug}:${entryPreviewCandidates.join("\n")}`)}
          {const previewAttemptIndex = $derived(previewAttemptByKey[previewAttemptKey] ?? 0)}
          {const entryPreviewSrc = $derived(entryPreviewCandidates[previewAttemptIndex] ?? null)}
          <span
            role="group"
            class="card preset-outlined-surface-200-800 bg-surface-100-900 group rounded-2xl flex flex-col justify-between p-5 transition-all duration-350 hover:-translate-y-1 hover:shadow-xl hover:border-primary-500/40 cursor-grab active:cursor-grabbing {draggedSlug ===
            entry.slug
              ? 'opacity-40'
              : ''}"
            aria-label={`Entry ${entry.slug}`}
            draggable="true"
            ondragstart={(e) => handleDragStart(e, entry.slug)}
            ondragend={handleDragEnd}
          >
            <a href={entryUrl(entry)} class="space-y-3 block focus:outline-none">
              {#if entryPreviewSrc}
                <div
                  class="aspect-video w-full overflow-hidden rounded-xl border border-surface-200-800 bg-surface-200-800/30"
                >
                  <img
                    src={entryPreviewSrc}
                    alt=""
                    loading="lazy"
                    class="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    onerror={() => advancePreviewCandidate(previewAttemptKey)}
                  />
                </div>
              {/if}

              <h3
                class="text-base font-extrabold text-surface-950-50 group-hover:text-primary-600-400 transition-colors line-clamp-2"
              >
                {String(entry.frontMatter?.[primaryField] ?? entry.slug)}
              </h3>
              <p
                class="badge preset-outlined-surface-200-800 bg-surface-50-950 font-mono text-[10px] max-w-full truncate"
              >
                {entry.slug}
              </p>
            </a>

            <div
              class="mt-5 flex items-center justify-between border-t border-surface-200-800 pt-3 text-[10px] text-surface-700-300"
            >
              <span class="truncate font-mono">{entry.path.split("/").pop()}</span>
              <div class="flex items-center gap-1">
                <Button.Root
                  type="button"
                  class="btn-icon btn-icon-sm hover:preset-tonal"
                  title="Move entry to folder"
                  aria-label={`Move ${entry.slug}`}
                  onclick={() =>
                    openMoveDialog({
                      slug: entry.slug,
                      title: String(entry.frontMatter?.[primaryField] ?? entry.slug),
                    })
                  }
                >
                  <FolderInput size={13} />
                </Button.Root>
                <a
                  href={entryUrl(entry)}
                  class="p-1 text-surface-700-300 group-hover:text-primary-500 group-hover:translate-x-0.5 transition-all"
                  aria-label={`Edit ${entry.slug}`}
                >
                  <ChevronRight size={14} />
                </a>
              </div>
            </div>
          </span>
        {/each}
      </div>
    {/if}
  {/if}
</section>

<CreateFolderDialog bind:open={createFolderOpen} targetPath={currentPath} onCreate={createFolder} />

<Dialog.Root bind:open={deleteDialogOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
    <Dialog.Content
      class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 p-6 shadow-xl"
    >
      <header class="flex items-start justify-between gap-4">
        <div class="space-y-1">
          <Dialog.Title class="flex items-center gap-2 text-lg font-bold text-error-500">
            <Trash size={16} />
            Delete folder
          </Dialog.Title>
          <Dialog.Description class="text-sm opacity-75">
            {#if deleteTarget}
              This will permanently delete
              <span class="font-mono font-semibold text-surface-950-50">{deleteTarget.path}</span>
              and all its contents from the repository. This action cannot be undone.
            {:else}
              Delete this folder and all its contents?
            {/if}
          </Dialog.Description>
        </div>
        <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
          <XIcon class="size-4" />
        </Dialog.Close>
      </header>
      {#if deleteError}
        <div
          class="card preset-tonal-error px-3 py-2 text-xs font-semibold flex items-center gap-2"
        >
          <TriangleAlert size={14} />
          <span>{deleteError}</span>
        </div>
      {/if}
      <footer class="flex justify-end gap-2 pt-2">
        <Button.Root
          type="button"
          class="btn preset-outlined-surface-200-800"
          onclick={closeDeleteDialog}
          disabled={deleting}
        >
          Cancel
        </Button.Root>
        <Button.Root
          type="button"
          class="btn preset-filled-error-500 gap-2"
          onclick={confirmDeleteFolder}
          disabled={deleting}
        >
          {#if deleting}
            <Progress.Root
              value={null}
              aria-label="Deleting"
              class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
            />
            Deleting...
          {:else}
            <Trash size={14} />
            Delete permanently
          {/if}
        </Button.Root>
      </footer>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<!-- Move Entry Dialog -->
{#if moveEntryTarget}
  <Dialog.Root
    open={true}
    onOpenChange={(isOpen) => {
      if (!isOpen) moveEntryTarget = null;
    }}
  >
    <Dialog.Portal>
      <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
      <Dialog.Content
        class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-xl"
      >
        <form class="space-y-4" onsubmit={submitMoveEntry}>
          <header class="flex items-start justify-between gap-4">
            <div class="space-y-1">
              <Dialog.Title class="text-lg font-bold">Move Markdown Entry</Dialog.Title>
              <Dialog.Description class="text-sm opacity-75">
                Move
                <span class="font-mono font-bold text-surface-950-50">
                  {moveEntryTarget.slug}.md
                </span>
                to another folder in this collection.
              </Dialog.Description>
            </div>
            <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
              <XIcon class="size-4" />
            </Dialog.Close>
          </header>
          <div class="space-y-3 py-2">
            <div class="card preset-tonal p-3 text-xs space-y-1">
              <div class="opacity-70">Current Folder:</div>
              <div class="font-mono font-semibold">
                {#if folder}
                  {folder}
                {:else}
                  / (Collection Root)
                {/if}
              </div>
            </div>

            <div class="space-y-1.5">
              <span class="label-text">Destination folder</span>
              {#if !isRoot || folders.length > 0}
                <div class="flex flex-wrap gap-1.5 pt-1">
                  {#if !isRoot}
                    <Button.Root
                      type="button"
                      class="btn btn-xs font-mono {destinationFolder === ''
                        ? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset'
                        : 'preset-outlined-surface-200-800 hover:preset-tonal'}"
                      onclick={() => (destinationFolder = "")}
                    >
                      / (Root)
                    </Button.Root>
                  {/if}
                  {#each folders as fEntry}
                    {const optionFolder = $derived(
                      folder ? `${folder}/${fEntry.name}` : fEntry.name,
                    )}
                    <Button.Root
                      type="button"
                      class="btn btn-xs font-mono {destinationFolder === optionFolder
                        ? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset'
                        : 'preset-outlined-surface-200-800 hover:preset-tonal'}"
                      onclick={() => (destinationFolder = optionFolder)}
                    >
                      {fEntry.name}
                    </Button.Root>
                  {/each}
                </div>
              {:else}
                <p class="text-xs opacity-70">No other folders yet — create one first.</p>
              {/if}
            </div>
          </div>
          {#if moveEntryError}
            <p class="text-xs font-semibold text-error-500" role="alert">{moveEntryError}</p>
          {/if}
          <footer class="flex justify-end gap-2 pt-2">
            <Button.Root
              type="button"
              class="btn preset-outlined-surface-200-800"
              onclick={() => (moveEntryTarget = null)}
              disabled={movingEntry}
            >
              Cancel
            </Button.Root>
            <Button.Root
              type="submit"
              class="btn preset-filled gap-2"
              disabled={movingEntry || destinationFolder === folder}
            >
              {#if movingEntry}
                <Progress.Root
                  value={null}
                  aria-label="Moving entry"
                  class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                />
              {/if}
              Move Entry
            </Button.Root>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{/if}
