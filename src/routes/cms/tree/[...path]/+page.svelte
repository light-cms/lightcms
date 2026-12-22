<script lang="ts">
import ArrowLeft from "@lucide/svelte/icons/arrow-left";
import ChevronRight from "@lucide/svelte/icons/chevron-right";
import File from "@lucide/svelte/icons/file";
import FileText from "@lucide/svelte/icons/file-text";
import Folder from "@lucide/svelte/icons/folder";
import FolderInput from "@lucide/svelte/icons/folder-input";
import FolderPlus from "@lucide/svelte/icons/folder-plus";
import GitBranch from "@lucide/svelte/icons/git-branch";
import Home from "@lucide/svelte/icons/home";
import Plus from "@lucide/svelte/icons/plus";
import Trash2 from "@lucide/svelte/icons/trash-2";
import XIcon from "@lucide/svelte/icons/x";
import { Dialog, Portal } from "@skeletonlabs/skeleton-svelte";
import { onMount } from "svelte";
import { collectionEntryUrl } from "#lib/cms-urls";
import { createLightCmsClient } from "#lib/orpc-client";
import { createCmsTools, registerWebMcpTools } from "#lib/webmcp";
import { goto, refreshAll } from "$app/navigation";
import type { PageData } from "./$types";

let { data, form }: { data: PageData; form?: { error?: string } | null } =
	$props();

const tree = $derived(data.tree);
const folders = $derived(tree.folders);
const files = $derived(tree.files);
const breadcrumbs = $derived(tree.breadcrumbs);
const currentPath = $derived(tree.currentPath);
const parentPath = $derived(tree.parentPath);
const query = $derived(data.query);
const selection = $derived(data.selection);

let createFolderOpen = $state(false);
let createFileOpen = $state(false);
let deleteItemTarget = $state<{
	type: "file" | "folder";
	path: string;
	name: string;
} | null>(null);
let moveFileTarget = $state<{
	path: string;
	name: string;
	currentDir: string;
} | null>(null);
let destinationFolderInput = $state("");
let newFilenameInput = $state("");
let draggedFilePath = $state<string | null>(null);
let dropTargetFolder = $state<string | null>(null);

function getFileEditUrl(fileItem: {
	path: string;
	extension?: string;
}): string | undefined {
	const collectionUrl = collectionEntryUrl(fileItem.path, query);
	if (collectionUrl) {
		return collectionUrl;
	}
	const ext = fileItem.extension?.toLowerCase();
	const isMarkdown = ext === "md" || ext === "mdx" || ext === "markdown";
	if (isMarkdown) {
		if (query) {
			return `/cms/edit/${fileItem.path}?${query}`;
		}
		return `/cms/edit/${fileItem.path}`;
	}
	return undefined;
}

function openMoveDialog(
	fileItem: { path: string; name: string },
	prefilledTargetFolder?: string,
) {
	const lastSlash = fileItem.path.lastIndexOf("/");
	let currentDir = "";
	if (lastSlash !== -1) {
		currentDir = fileItem.path.slice(0, lastSlash);
	}
	moveFileTarget = { path: fileItem.path, name: fileItem.name, currentDir };
	if (prefilledTargetFolder !== undefined) {
		destinationFolderInput = prefilledTargetFolder;
	} else {
		destinationFolderInput = currentDir;
	}
	newFilenameInput = fileItem.name;
}

function handleDragStart(
	e: DragEvent,
	fileItem: { path: string; name: string },
) {
	draggedFilePath = fileItem.path;
	if (e.dataTransfer) {
		e.dataTransfer.effectAllowed = "move";
		e.dataTransfer.setData("text/plain", fileItem.path);
	}
}

function handleDragEnd() {
	draggedFilePath = null;
	dropTargetFolder = null;
}

function handleDragOverFolder(e: DragEvent, folderPath: string) {
	if (!draggedFilePath) return;
	e.preventDefault();
	if (e.dataTransfer) {
		e.dataTransfer.dropEffect = "move";
	}
	dropTargetFolder = folderPath;
}

function handleDragLeaveFolder(folderPath: string) {
	if (dropTargetFolder === folderPath) {
		dropTargetFolder = null;
	}
}

function handleDropOnFolder(e: DragEvent, targetFolderPath: string) {
	e.preventDefault();
	dropTargetFolder = null;
	if (!draggedFilePath) return;
	const movingPath = draggedFilePath;
	draggedFilePath = null;
	const filename = movingPath.split("/").pop() ?? "";
	openMoveDialog({ path: movingPath, name: filename }, targetFolderPath);
}

function treePathUrl(path: string): string {
	const trimmed = path.replace(/^\/+|\/+$/g, "");
	if (!trimmed) {
		return `/cms/tree?${query}`;
	}
	return `/cms/tree/${trimmed}?${query}`;
}

onMount(() => {
	return registerWebMcpTools(
		createCmsTools({
			getState: () => ({
				authenticated: true,
				selection: selection ?? null,
				currentTreePath: currentPath,
				preloadedFolders: folders,
				preloadedFiles: files,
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
  <title>{currentPath ? `${currentPath} | LightCMS File Explorer` : "Repository Tree | LightCMS"}</title>
</svelte:head>

<div class="space-y-6">
  <div class="flex flex-col gap-4 border-b border-surface-200-800 pb-6 md:flex-row md:items-center md:justify-between">
    <div class="space-y-2">
      <div class="flex items-center gap-2 text-xs font-semibold text-surface-700-300">
        <a href="/cms" class="hover:text-surface-950-50 transition-colors">Repositories</a>
        <ChevronRight size={14} />
        <span class="font-mono text-surface-950-50 font-bold">{selection.repository}</span>
        <span class="badge preset-outlined-surface-200-800 bg-surface-100-900 gap-1 text-[11px] font-mono">
          <GitBranch size={12} class="text-primary-600-400" />
          {selection.branch ?? "default"}
        </span>
      </div>
      <h1 class="text-2xl font-black tracking-tight text-surface-950-50 sm:text-3xl">
        Repository Explorer
      </h1>
    </div>

    <div class="flex items-center gap-2.5">
      <button
        type="button"
        class="btn btn-sm preset-outlined-surface-200-800 gap-1.5 text-xs font-semibold hover:preset-tonal"
        onclick={() => (createFolderOpen = true)}
      >
        <FolderPlus size={14} /> New Folder
      </button>
      <button
        type="button"
        class="btn btn-sm preset-filled gap-1.5 text-xs font-semibold"
        onclick={() => (createFileOpen = true)}
      >
        <Plus size={14} /> New File
      </button>
    </div>
  </div>

  <!-- Breadcrumbs Bar -->
  <nav class="card preset-outlined-surface-200-800 bg-surface-100-900 flex items-center gap-1.5 overflow-x-auto px-4 py-3 text-xs font-medium shadow-xs">
    {#each breadcrumbs as crumb, i}
      {#if i > 0}
        <ChevronRight size={14} class="text-surface-700-300 shrink-0" />
      {/if}
      <a
        href={treePathUrl(crumb.path)}
        class="flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:preset-tonal {i === breadcrumbs.length - 1 ? 'font-bold text-surface-950-50 preset-tonal' : 'text-surface-700-300'}"
      >
        {#if i === 0}
          <Home size={14} class="text-primary-600-400" />
        {:else}
          <Folder size={14} class="text-primary-600-400/80" />
        {/if}
        <span>{crumb.name}</span>
      </a>
    {/each}
  </nav>

  <!-- Error feedback if any -->
  {#if form?.error || data.error}
    <div class="card preset-tonal-error border border-error-300-700 p-4 text-xs font-semibold">
      {form?.error ?? data.error}
    </div>
  {/if}

  <!-- Directory Contents Table/List -->
  <div class="card preset-outlined-surface-200-800 bg-surface-100-900 overflow-hidden rounded-2xl shadow-xs">
    <div class="border-b border-surface-200-800 bg-surface-200-800/40 px-5 py-3 text-xs font-bold text-surface-700-300 flex items-center justify-between">
      <span>Files & Folders ({folders.length + files.length})</span>
      <span class="font-mono text-[11px]">{currentPath || "/"}</span>
    </div>

    {#if parentPath !== null}
      <a
        href={treePathUrl(parentPath)}
        class="flex items-center gap-3 border-b border-surface-200-800 px-5 py-3 text-xs font-semibold text-surface-700-300 hover:bg-surface-200-800/40 hover:text-surface-950-50 transition-colors {dropTargetFolder === parentPath ? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset' : ''}"
        ondragover={(e) => handleDragOverFolder(e, parentPath)}
        ondragleave={() => handleDragLeaveFolder(parentPath)}
        ondrop={(e) => handleDropOnFolder(e, parentPath)}
      >
        <ArrowLeft size={16} class="text-surface-700-300" />
        <span>.. (Parent Directory)</span>
      </a>
    {/if}

    {#if folders.length === 0 && files.length === 0}
      <div class="flex flex-col items-center justify-center py-16 text-center text-surface-700-300">
        <Folder size={36} class="mb-3 opacity-30 text-primary-500" />
        <p class="text-sm font-semibold">This directory is empty</p>
        <p class="mt-1 text-xs">Create a file or folder above to start managing content here.</p>
      </div>
    {:else}
      <div class="divide-y divide-surface-200-800">
        <!-- Folders List -->
        {#each folders as folderItem}
          <section
            class="group flex items-center justify-between px-5 py-3 hover:bg-surface-200-800/40 transition-colors {dropTargetFolder === folderItem.path ? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset' : ''}"
            aria-label={`Folder ${folderItem.name}`}
            ondragover={(e) => handleDragOverFolder(e, folderItem.path)}
            ondragleave={() => handleDragLeaveFolder(folderItem.path)}
            ondrop={(e) => handleDropOnFolder(e, folderItem.path)}
          >
            <a
              href={treePathUrl(folderItem.path)}
              class="flex items-center gap-3 min-w-0 flex-1"
            >
              <div class="flex size-8 shrink-0 items-center justify-center rounded-lg preset-tonal-primary">
                <Folder size={16} />
              </div>
              <span class="font-semibold text-xs text-surface-950-50 truncate group-hover:text-primary-600-400 transition-colors">
                {folderItem.name}
              </span>
            </a>
            <div class="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                class="btn-icon btn-icon-sm hover:preset-tonal-error text-error-500"
                onclick={() => (deleteItemTarget = { type: "folder", path: folderItem.path, name: folderItem.name })}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </section>
        {/each}

        <!-- Files List -->
        {#each files as fileItem}
          {const editUrl = $derived(getFileEditUrl(fileItem))}
          <section
            class="group flex items-center justify-between px-5 py-3 hover:bg-surface-200-800/40 transition-colors cursor-grab active:cursor-grabbing {draggedFilePath === fileItem.path ? 'opacity-40' : ''}"
            aria-label={`File ${fileItem.name}`}
            draggable="true"
            ondragstart={(e) => handleDragStart(e, fileItem)}
            ondragend={handleDragEnd}
          >

            <a
              href={editUrl}
              class="flex items-center gap-3 min-w-0 flex-1 {editUrl ? 'cursor-pointer' : 'cursor-default'}"
            >
              <div class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-200-800 text-surface-700-300 group-hover:preset-tonal-primary transition-colors">
                {#if fileItem.extension === "md" || fileItem.extension === "mdx" || fileItem.extension === "markdown"}
                  <FileText size={16} />
                {:else}
                  <File size={16} />
                {/if}
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="font-semibold text-xs text-surface-950-50 truncate group-hover:text-primary-600-400 transition-colors">
                    {fileItem.name}
                  </span>
                  {#if fileItem.extension}
                    <span class="badge preset-outlined-surface-200-800 bg-surface-50-950 font-mono text-[10px]">
                      .{fileItem.extension}
                    </span>
                  {/if}
                </div>
              </div>
            </a>

            <div class="flex items-center gap-1.5">
              {#if editUrl}
                <a
                  href={editUrl}
                  class="btn btn-xs preset-tonal-primary font-semibold hover:preset-filled-primary-500"
                >
                  Edit
                </a>
              {/if}
              <button
                type="button"
                class="btn-icon btn-icon-sm hover:preset-tonal"
                title="Move file"
                aria-label={`Move file ${fileItem.name}`}
                onclick={() => openMoveDialog(fileItem)}
              >
                <FolderInput size={14} />
              </button>
              <button
                type="button"
                class="btn-icon btn-icon-sm hover:preset-tonal-error text-error-500"
                title="Delete file"
                aria-label={`Delete file ${fileItem.name}`}
                onclick={() => (deleteItemTarget = { type: "file", path: fileItem.path, name: fileItem.name })}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </section>
        {/each}
      </div>
    {/if}

  </div>
</div>

<!-- Create Folder Dialog -->
<Dialog open={createFolderOpen} onOpenChange={(details) => (createFolderOpen = details.open)}>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
    <Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <Dialog.Content class="card bg-surface-50-950 border border-surface-200-800 w-full max-w-md p-6 shadow-xl">
        <form method="POST" action={`?/createFolder${query ? `&${query}` : ""}`} class="space-y-4">
          <header class="flex items-start justify-between gap-4">
            <div class="space-y-1">
              <Dialog.Title class="text-lg font-bold">Create New Folder</Dialog.Title>
              <Dialog.Description class="text-sm opacity-75">
                Add a folder inside <span class="font-mono text-surface-950-50">{currentPath || "/"}</span>.
              </Dialog.Description>
            </div>
            <Dialog.CloseTrigger class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
              <XIcon class="size-4" />
            </Dialog.CloseTrigger>
          </header>
          <label class="label">
            <span class="label-text">Folder Name</span>
            <input
              id="folder-name"
              name="name"
              class="input"
              placeholder="e.g. docs or blog"
              required
              autocomplete="off"
            />
          </label>
          <footer class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              class="btn preset-outlined-surface-200-800"
              onclick={() => (createFolderOpen = false)}
            >
              Cancel
            </button>
            <button type="submit" class="btn preset-filled">Create Folder</button>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>

<!-- Create File Dialog -->
<Dialog open={createFileOpen} onOpenChange={(details) => (createFileOpen = details.open)}>
  <Portal>
    <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
    <Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <Dialog.Content class="card bg-surface-50-950 border border-surface-200-800 w-full max-w-md p-6 shadow-xl">
        <form method="POST" action={`?/createFile${query ? `&${query}` : ""}`} class="space-y-4">
          <header class="flex items-start justify-between gap-4">
            <div class="space-y-1">
              <Dialog.Title class="text-lg font-bold">Create New File</Dialog.Title>
              <Dialog.Description class="text-sm opacity-75">
                Create a file inside <span class="font-mono text-surface-950-50">{currentPath || "/"}</span>.
              </Dialog.Description>
            </div>
            <Dialog.CloseTrigger class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
              <XIcon class="size-4" />
            </Dialog.CloseTrigger>
          </header>
          <label class="label">
            <span class="label-text">File Name</span>
            <input
              id="file-name"
              name="filename"
              class="input"
              placeholder="e.g. post.md, config.json, or guide.mdx"
              required
              autocomplete="off"
            />
          </label>
          <footer class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              class="btn preset-outlined-surface-200-800"
              onclick={() => (createFileOpen = false)}
            >
              Cancel
            </button>
            <button type="submit" class="btn preset-filled">Create File</button>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Positioner>
  </Portal>
</Dialog>

<!-- Delete Confirmation Dialog -->
{#if deleteItemTarget}
  <Dialog
    open={true}
    onOpenChange={(details) => {
      if (!details.open) deleteItemTarget = null;
    }}
  >
    <Portal>
      <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
      <Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <Dialog.Content class="card bg-surface-50-950 border border-surface-200-800 w-full max-w-md p-6 shadow-xl">
          <form
            method="POST"
            action={deleteItemTarget.type === "file" ? `?/deleteFile${query ? `&${query}` : ""}` : `?/deleteFolder${query ? `&${query}` : ""}`}
            class="space-y-4"
          >
            <input
              type="hidden"
              name={deleteItemTarget.type === "file" ? "filePath" : "folderPath"}
              value={deleteItemTarget.path}
            />
            <header class="flex items-start justify-between gap-4">
              <div class="space-y-1">
                <Dialog.Title class="text-lg font-bold">
                  Delete {deleteItemTarget.type === "file" ? "File" : "Folder"}
                </Dialog.Title>
                <Dialog.Description class="text-sm opacity-75">
                  Are you sure you want to delete <span class="font-mono font-bold text-surface-950-50">{deleteItemTarget.name}</span>?
                  This will create a commit removing it from GitHub.
                </Dialog.Description>
              </div>
              <Dialog.CloseTrigger class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
                <XIcon class="size-4" />
              </Dialog.CloseTrigger>
            </header>
            <footer class="flex justify-end gap-2 pt-2">
              <button
                type="button"
                class="btn preset-outlined-surface-200-800"
                onclick={() => (deleteItemTarget = null)}
              >
                Cancel
              </button>
              <button type="submit" class="btn preset-filled-error-500">Confirm Delete</button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Positioner>
    </Portal>
  </Dialog>
{/if}

<!-- Move File Dialog -->
{#if moveFileTarget}
  <Dialog
    open={true}
    onOpenChange={(details) => {
      if (!details.open) moveFileTarget = null;
    }}
  >
    <Portal>
      <Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
      <Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <Dialog.Content class="card bg-surface-50-950 border border-surface-200-800 w-full max-w-md p-6 shadow-xl">
          <form method="POST" action={`?/moveFile${query ? `&${query}` : ""}`} class="space-y-4">
            <input type="hidden" name="sourcePath" value={moveFileTarget.path} />
            <header class="flex items-start justify-between gap-4">
              <div class="space-y-1">
                <Dialog.Title class="text-lg font-bold">Move File</Dialog.Title>
                <Dialog.Description class="text-sm opacity-75">
                  Move <span class="font-mono font-bold text-surface-950-50">{moveFileTarget.name}</span> to another folder.
                </Dialog.Description>
              </div>
              <Dialog.CloseTrigger class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
                <XIcon class="size-4" />
              </Dialog.CloseTrigger>
            </header>
            <div class="space-y-3 py-2">
              <div class="card preset-tonal p-3 text-xs space-y-1">
                <div class="opacity-70">Current location:</div>
                <div class="font-mono font-semibold truncate">
                  {#if moveFileTarget.currentDir}
                    {moveFileTarget.currentDir}
                  {:else}
                    / (Root)
                  {/if}
                </div>
              </div>

              <label class="label">
                <span class="label-text">Destination Folder</span>
                <input
                  id="destination-folder"
                  name="destinationFolder"
                  class="input"
                  bind:value={destinationFolderInput}
                  placeholder="e.g. content/posts or leave blank for root"
                  autocomplete="off"
                />
              </label>

              {#if folders.length > 0 || parentPath !== null || moveFileTarget.currentDir}
                <div class="space-y-1">
                  <span class="label-text">Quick select folder:</span>
                  <div class="flex flex-wrap gap-1.5 pt-1">
                    {#if moveFileTarget.currentDir}
                      <button
                        type="button"
                        class="btn btn-xs preset-outlined-surface-200-800 font-mono hover:preset-tonal"
                        onclick={() => (destinationFolderInput = "")}
                      >
                        / (Root)
                      </button>
                    {/if}
                    {#if parentPath !== null && parentPath !== moveFileTarget.currentDir}
                      <button
                        type="button"
                        class="btn btn-xs preset-outlined-surface-200-800 font-mono hover:preset-tonal"
                        onclick={() => (destinationFolderInput = parentPath)}
                      >
                        .. ({#if parentPath}{parentPath}{:else}Root{/if})
                      </button>
                    {/if}
                    {#each folders as fItem}
                      <button
                        type="button"
                        class="btn btn-xs preset-outlined-surface-200-800 font-mono hover:preset-tonal"
                        onclick={() => (destinationFolderInput = fItem.path)}
                      >
                        {fItem.name}
                      </button>
                    {/each}
                  </div>
                </div>
              {/if}

              <label class="label">
                <span class="label-text">Filename</span>
                <input
                  id="new-filename"
                  name="newFilename"
                  class="input"
                  bind:value={newFilenameInput}
                  required
                  autocomplete="off"
                />
              </label>
            </div>

            <footer class="flex justify-end gap-2 pt-2">
              <button
                type="button"
                class="btn preset-outlined-surface-200-800"
                onclick={() => (moveFileTarget = null)}
              >
                Cancel
              </button>
              <button type="submit" class="btn preset-filled">Move File</button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Positioner>
    </Portal>
  </Dialog>
{/if}

