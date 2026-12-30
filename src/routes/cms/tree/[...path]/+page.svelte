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
import { Button, Dialog, Input, Label, Progress } from "bits-ui";
import { onMount } from "svelte";
import { toast } from "svelte-sonner";
import { collectionEntryUrl } from "#lib/cms-urls";
import { createLightCmsClient } from "#lib/orpc-client";
import { createCmsTools, registerWebMcpTools } from "#lib/webmcp";
import { goto, refreshAll } from "$app/navigation";
import type { PageData } from "./$types";

let { data }: { data: PageData } = $props();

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
let folderNameInput = $state("");
let fileNameInput = $state("");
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
let actionPending = $state(false);
let actionError = $state("");
const displayedError = $derived(actionError || data.error);

$effect(() => {
	if (createFolderOpen) {
		folderNameInput = "";
		actionError = "";
	}
});

$effect(() => {
	if (createFileOpen) {
		fileNameInput = "";
		actionError = "";
	}
});

function getSelectionInput() {
	if (!selection?.installationId || !selection?.repository) {
		throw new Error(
			"Missing repository selection. Please re-select your repository.",
		);
	}
	return {
		installationId: selection.installationId,
		repository: selection.repository,
		branch: selection.branch ?? undefined,
	};
}

async function runAction(
	action: (client: ReturnType<typeof createLightCmsClient>) => Promise<void>,
) {
	if (actionPending) return;
	actionPending = true;
	actionError = "";
	try {
		await action(createLightCmsClient());
	} catch (cause) {
		actionError = cause instanceof Error ? cause.message : String(cause);
		toast.error(actionError);
	} finally {
		actionPending = false;
	}
}

async function submitCreateFolder(event: SubmitEvent) {
	event.preventDefault();
	const name = folderNameInput.trim();
	if (!name) {
		actionError = "Folder name is required.";
		return;
	}
	await runAction(async (client) => {
		await client.cms.createFolder({
			...getSelectionInput(),
			targetPath: currentPath,
			name,
		});
		toast.success(`Created folder "${name}"`);
		createFolderOpen = false;
		await refreshAll();
	});
}

async function submitCreateFile(event: SubmitEvent) {
	event.preventDefault();
	const filename = fileNameInput.trim();
	if (!filename) {
		actionError = "Filename is required.";
		return;
	}
	const fullFilePath = currentPath ? `${currentPath}/${filename}` : filename;
	const initialContent =
		filename.endsWith(".md") || filename.endsWith(".mdx")
			? `---\ntitle: "${filename.replace(/\.(md|mdx)$/, "")}"\ndate: "${new Date().toISOString()}"\n---\n\n`
			: "";
	await runAction(async (client) => {
		await client.cms.createFile({
			...getSelectionInput(),
			filePath: fullFilePath,
			content: initialContent,
			message: `Create ${fullFilePath}`,
		});
		toast.success(`Created file "${fullFilePath}"`);
		createFileOpen = false;
		await goto(
			collectionEntryUrl(fullFilePath, query) ?? treePathUrl(currentPath),
			{
				refreshAll: true,
			},
		);
	});
}

async function submitDeleteItem(event: SubmitEvent) {
	event.preventDefault();
	if (!deleteItemTarget) return;
	const target = deleteItemTarget;
	await runAction(async (client) => {
		if (target.type === "file") {
			await client.cms.removeFile({
				...getSelectionInput(),
				filePath: target.path,
				message: `Delete ${target.path}`,
			});
		} else {
			await client.cms.deleteFolder({
				...getSelectionInput(),
				directoryPath: target.path,
			});
		}
		toast.success(`Deleted ${target.type} "${target.name}"`);
		deleteItemTarget = null;
		await refreshAll();
	});
}

async function submitMoveFile(event: SubmitEvent) {
	event.preventDefault();
	if (!moveFileTarget) return;
	const sourcePath = moveFileTarget.path;
	const filename = newFilenameInput.trim();
	if (!filename) {
		actionError = "Filename is required.";
		return;
	}
	const normalizedFolder = destinationFolderInput
		.trim()
		.replace(/^\/+|\/+$/g, "");
	const destinationPath = normalizedFolder
		? `${normalizedFolder}/${filename}`
		: filename;
	if (destinationPath === sourcePath) {
		actionError = "Source and destination paths must be different.";
		return;
	}
	await runAction(async (client) => {
		await client.cms.moveFile({
			...getSelectionInput(),
			fromPath: sourcePath,
			toPath: destinationPath,
			message: `Move ${sourcePath} to ${destinationPath}`,
		});
		toast.success(`Moved "${sourcePath}" to "${destinationPath}"`);
		moveFileTarget = null;
		await refreshAll();
	});
}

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
	actionError = "";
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
  <title>
    {currentPath ? `${currentPath} | LightCMS File Explorer` : "Repository Tree | LightCMS"}
  </title>
</svelte:head>

<div class="space-y-6">
  <div
    class="flex flex-col gap-4 border-b border-surface-200-800 pb-6 md:flex-row md:items-center md:justify-between"
  >
    <div class="space-y-2">
      <div class="flex items-center gap-2 text-xs font-semibold text-surface-700-300">
        <a href="/cms" class="hover:text-surface-950-50 transition-colors">Repositories</a>
        <ChevronRight size={14} />
        <span class="font-mono text-surface-950-50 font-bold">{selection.repository}</span>
        <span
          class="badge preset-outlined-surface-200-800 bg-surface-100-900 gap-1 text-[11px] font-mono"
        >
          <GitBranch size={12} class="text-primary-600-400" />
          {selection.branch ?? "default"}
        </span>
      </div>
      <h1 class="text-2xl font-black tracking-tight text-surface-950-50 sm:text-3xl">
        Repository Explorer
      </h1>
    </div>

    <div class="flex items-center gap-2.5">
      <Button.Root
        type="button"
        class="btn btn-sm preset-outlined-surface-200-800 gap-1.5 text-xs font-semibold hover:preset-tonal"
        onclick={() => (createFolderOpen = true)}
      >
        <FolderPlus size={14} /> New Folder
      </Button.Root>
      <Button.Root
        type="button"
        class="btn btn-sm preset-filled gap-1.5 text-xs font-semibold"
        onclick={() => (createFileOpen = true)}
      >
        <Plus size={14} /> New File
      </Button.Root>
    </div>
  </div>

  <!-- Breadcrumbs Bar -->
  <nav
    class="card preset-outlined-surface-200-800 bg-surface-100-900 flex items-center gap-1.5 overflow-x-auto px-4 py-3 text-xs font-medium shadow-xs"
  >
    {#each breadcrumbs as crumb, i}
      {#if i > 0}
        <ChevronRight size={14} class="text-surface-700-300 shrink-0" />
      {/if}
      <a
        href={treePathUrl(crumb.path)}
        class="flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:preset-tonal {i ===
        breadcrumbs.length - 1
          ? 'font-bold text-surface-950-50 preset-tonal'
          : 'text-surface-700-300'}"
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
  {#if displayedError}
    <div
      class="card preset-tonal-error border border-error-300-700 p-4 text-xs font-semibold"
      role="alert"
    >
      {displayedError}
    </div>
  {/if}

  <!-- Directory Contents Table/List -->
  <div
    class="card preset-outlined-surface-200-800 bg-surface-100-900 overflow-hidden rounded-2xl shadow-xs"
  >
    <div
      class="border-b border-surface-200-800 bg-surface-200-800/40 px-5 py-3 text-xs font-bold text-surface-700-300 flex items-center justify-between"
    >
      <span>Files & Folders ({folders.length + files.length})</span>
      <span class="font-mono text-[11px]">{currentPath || "/"}</span>
    </div>

    {#if parentPath !== null}
      <a
        href={treePathUrl(parentPath)}
        class="flex items-center gap-3 border-b border-surface-200-800 px-5 py-3 text-xs font-semibold text-surface-700-300 hover:bg-surface-200-800/40 hover:text-surface-950-50 transition-colors {dropTargetFolder ===
        parentPath
          ? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset'
          : ''}"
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
            class="group flex items-center justify-between px-5 py-3 hover:bg-surface-200-800/40 transition-colors {dropTargetFolder ===
            folderItem.path
              ? 'preset-tonal-primary ring-2 ring-primary-500/40 ring-inset'
              : ''}"
            aria-label={`Folder ${folderItem.name}`}
            ondragover={(e) => handleDragOverFolder(e, folderItem.path)}
            ondragleave={() => handleDragLeaveFolder(folderItem.path)}
            ondrop={(e) => handleDropOnFolder(e, folderItem.path)}
          >
            <a href={treePathUrl(folderItem.path)} class="flex items-center gap-3 min-w-0 flex-1">
              <div
                class="flex size-8 shrink-0 items-center justify-center rounded-lg preset-tonal-primary"
              >
                <Folder size={16} />
              </div>
              <span
                class="font-semibold text-xs text-surface-950-50 truncate group-hover:text-primary-600-400 transition-colors"
              >
                {folderItem.name}
              </span>
            </a>
            <div
              class="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <Button.Root
                type="button"
                class="btn-icon btn-icon-sm hover:preset-tonal-error text-error-500"
                onclick={() => {
                  actionError = "";
                  deleteItemTarget = {
                    type: "folder",
                    path: folderItem.path,
                    name: folderItem.name,
                  };
                }}
              >
                <Trash2 size={14} />
              </Button.Root>
            </div>
          </section>
        {/each}

        <!-- Files List -->
        {#each files as fileItem}
          {const editUrl = $derived(getFileEditUrl(fileItem))}
          <section
            class="group flex items-center justify-between px-5 py-3 hover:bg-surface-200-800/40 transition-colors cursor-grab active:cursor-grabbing {draggedFilePath ===
            fileItem.path
              ? 'opacity-40'
              : ''}"
            aria-label={`File ${fileItem.name}`}
            draggable="true"
            ondragstart={(e) => handleDragStart(e, fileItem)}
            ondragend={handleDragEnd}
          >
            <a
              href={editUrl}
              class="flex items-center gap-3 min-w-0 flex-1 {editUrl
                ? 'cursor-pointer'
                : 'cursor-default'}"
            >
              <div
                class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-200-800 text-surface-700-300 group-hover:preset-tonal-primary transition-colors"
              >
                {#if
                  fileItem.extension === "md" ||
                  fileItem.extension === "mdx" ||
                  fileItem.extension === "markdown"
                }
                  <FileText size={16} />
                {:else}
                  <File size={16} />
                {/if}
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span
                    class="font-semibold text-xs text-surface-950-50 truncate group-hover:text-primary-600-400 transition-colors"
                  >
                    {fileItem.name}
                  </span>
                  {#if fileItem.extension}
                    <span
                      class="badge preset-outlined-surface-200-800 bg-surface-50-950 font-mono text-[10px]"
                    >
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
              <Button.Root
                type="button"
                class="btn-icon btn-icon-sm hover:preset-tonal"
                title="Move file"
                aria-label={`Move file ${fileItem.name}`}
                onclick={() => openMoveDialog(fileItem)}
              >
                <FolderInput size={14} />
              </Button.Root>
              <Button.Root
                type="button"
                class="btn-icon btn-icon-sm hover:preset-tonal-error text-error-500"
                title="Delete file"
                aria-label={`Delete file ${fileItem.name}`}
                onclick={() => {
                  actionError = "";
                  deleteItemTarget = { type: "file", path: fileItem.path, name: fileItem.name };
                }}
              >
                <Trash2 size={14} />
              </Button.Root>
            </div>
          </section>
        {/each}
      </div>
    {/if}
  </div>
</div>

<!-- Create Folder Dialog -->
<Dialog.Root bind:open={createFolderOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
    <Dialog.Content
      class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-xl"
    >
      <form class="space-y-4" onsubmit={submitCreateFolder}>
        <header class="flex items-start justify-between gap-4">
          <div class="space-y-1">
            <Dialog.Title class="text-lg font-bold">Create New Folder</Dialog.Title>
            <Dialog.Description class="text-sm opacity-75">
              Add a folder inside
              <span class="font-mono text-surface-950-50">{currentPath || "/"}</span>.
            </Dialog.Description>
          </div>
          <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
            <XIcon class="size-4" />
          </Dialog.Close>
        </header>
        <Label.Root class="label" for="folder-name">
          <span class="label-text">Folder Name</span>
          <Input.Root
            id="folder-name"
            name="name"
            class="input"
            bind:value={folderNameInput}
            placeholder="e.g. docs or blog"
            required
            autocomplete="off"
          />
        </Label.Root>
        {#if actionError}
          <p class="text-xs font-semibold text-error-500" role="alert">{actionError}</p>
        {/if}
        <footer class="flex justify-end gap-2 pt-2">
          <Button.Root
            type="button"
            class="btn preset-outlined-surface-200-800"
            onclick={() => (createFolderOpen = false)}
            disabled={actionPending}
          >
            Cancel
          </Button.Root>
          <Button.Root type="submit" class="btn preset-filled gap-2" disabled={actionPending}>
            {#if actionPending}
              <Progress.Root
                value={null}
                aria-label="Creating folder"
                class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
              />
            {/if}
            Create Folder
          </Button.Root>
        </footer>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<!-- Create File Dialog -->
<Dialog.Root bind:open={createFileOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
    <Dialog.Content
      class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-xl"
    >
      <form class="space-y-4" onsubmit={submitCreateFile}>
        <header class="flex items-start justify-between gap-4">
          <div class="space-y-1">
            <Dialog.Title class="text-lg font-bold">Create New File</Dialog.Title>
            <Dialog.Description class="text-sm opacity-75">
              Create a file inside
              <span class="font-mono text-surface-950-50">{currentPath || "/"}</span>.
            </Dialog.Description>
          </div>
          <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
            <XIcon class="size-4" />
          </Dialog.Close>
        </header>
        <Label.Root class="label" for="file-name">
          <span class="label-text">File Name</span>
          <Input.Root
            id="file-name"
            name="filename"
            class="input"
            bind:value={fileNameInput}
            placeholder="e.g. post.md, config.json, or guide.mdx"
            required
            autocomplete="off"
          />
        </Label.Root>
        {#if actionError}
          <p class="text-xs font-semibold text-error-500" role="alert">{actionError}</p>
        {/if}
        <footer class="flex justify-end gap-2 pt-2">
          <Button.Root
            type="button"
            class="btn preset-outlined-surface-200-800"
            onclick={() => (createFileOpen = false)}
            disabled={actionPending}
          >
            Cancel
          </Button.Root>
          <Button.Root type="submit" class="btn preset-filled gap-2" disabled={actionPending}>
            {#if actionPending}
              <Progress.Root
                value={null}
                aria-label="Creating file"
                class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
              />
            {/if}
            Create File
          </Button.Root>
        </footer>
      </form>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<!-- Delete Confirmation Dialog -->
{#if deleteItemTarget}
  <Dialog.Root
    open={true}
    onOpenChange={(isOpen) => {
      if (!isOpen) deleteItemTarget = null;
    }}
  >
    <Dialog.Portal>
      <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
      <Dialog.Content
        class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-xl"
      >
        <form class="space-y-4" onsubmit={submitDeleteItem}>
          <header class="flex items-start justify-between gap-4">
            <div class="space-y-1">
              <Dialog.Title class="text-lg font-bold">
                Delete {deleteItemTarget.type === "file" ? "File" : "Folder"}
              </Dialog.Title>
              <Dialog.Description class="text-sm opacity-75">
                Are you sure you want to delete
                <span class="font-mono font-bold text-surface-950-50">
                  {deleteItemTarget.name}
                </span>? This will create a commit removing it from GitHub.
              </Dialog.Description>
            </div>
            <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
              <XIcon class="size-4" />
            </Dialog.Close>
          </header>
          {#if actionError}
            <p class="text-xs font-semibold text-error-500" role="alert">{actionError}</p>
          {/if}
          <footer class="flex justify-end gap-2 pt-2">
            <Button.Root
              type="button"
              class="btn preset-outlined-surface-200-800"
              onclick={() => (deleteItemTarget = null)}
              disabled={actionPending}
            >
              Cancel
            </Button.Root>
            <Button.Root
              type="submit"
              class="btn preset-filled-error-500 gap-2"
              disabled={actionPending}
            >
              {#if actionPending}
                <Progress.Root
                  value={null}
                  aria-label="Deleting"
                  class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                />
              {/if}
              Confirm Delete
            </Button.Root>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{/if}

<!-- Move File Dialog -->
{#if moveFileTarget}
  <Dialog.Root
    open={true}
    onOpenChange={(isOpen) => {
      if (!isOpen) moveFileTarget = null;
    }}
  >
    <Dialog.Portal>
      <Dialog.Overlay class="fixed inset-0 z-50 bg-surface-50-950/50 transition-opacity" />
      <Dialog.Content
        class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 p-6 shadow-xl"
      >
        <form class="space-y-4" onsubmit={submitMoveFile}>
          <header class="flex items-start justify-between gap-4">
            <div class="space-y-1">
              <Dialog.Title class="text-lg font-bold">Move File</Dialog.Title>
              <Dialog.Description class="text-sm opacity-75">
                Move
                <span class="font-mono font-bold text-surface-950-50">{moveFileTarget.name}</span>
                to another folder.
              </Dialog.Description>
            </div>
            <Dialog.Close class="btn-icon hover:preset-tonal shrink-0" aria-label="Close">
              <XIcon class="size-4" />
            </Dialog.Close>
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

            <Label.Root class="label" for="destination-folder">
              <span class="label-text">Destination Folder</span>
              <Input.Root
                id="destination-folder"
                name="destinationFolder"
                class="input"
                bind:value={destinationFolderInput}
                placeholder="e.g. content/posts or leave blank for root"
                autocomplete="off"
              />
            </Label.Root>

            {#if folders.length > 0 || parentPath !== null || moveFileTarget.currentDir}
              <div class="space-y-1">
                <span class="label-text">Quick select folder:</span>
                <div class="flex flex-wrap gap-1.5 pt-1">
                  {#if moveFileTarget.currentDir}
                    <Button.Root
                      type="button"
                      class="btn btn-xs preset-outlined-surface-200-800 font-mono hover:preset-tonal"
                      onclick={() => (destinationFolderInput = "")}
                    >
                      / (Root)
                    </Button.Root>
                  {/if}
                  {#if parentPath !== null && parentPath !== moveFileTarget.currentDir}
                    <Button.Root
                      type="button"
                      class="btn btn-xs preset-outlined-surface-200-800 font-mono hover:preset-tonal"
                      onclick={() => (destinationFolderInput = parentPath)}
                    >
                      .. ({#if parentPath}{parentPath}{:else}Root{/if})
                    </Button.Root>
                  {/if}
                  {#each folders as fItem}
                    <Button.Root
                      type="button"
                      class="btn btn-xs preset-outlined-surface-200-800 font-mono hover:preset-tonal"
                      onclick={() => (destinationFolderInput = fItem.path)}
                    >
                      {fItem.name}
                    </Button.Root>
                  {/each}
                </div>
              </div>
            {/if}

            <Label.Root class="label" for="new-filename">
              <span class="label-text">Filename</span>
              <Input.Root
                id="new-filename"
                name="newFilename"
                class="input"
                bind:value={newFilenameInput}
                required
                autocomplete="off"
              />
            </Label.Root>
          </div>

          {#if actionError}
            <p class="text-xs font-semibold text-error-500" role="alert">{actionError}</p>
          {/if}
          <footer class="flex justify-end gap-2 pt-2">
            <Button.Root
              type="button"
              class="btn preset-outlined-surface-200-800"
              onclick={() => (moveFileTarget = null)}
              disabled={actionPending}
            >
              Cancel
            </Button.Root>
            <Button.Root type="submit" class="btn preset-filled gap-2" disabled={actionPending}>
              {#if actionPending}
                <Progress.Root
                  value={null}
                  aria-label="Moving file"
                  class="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                />
              {/if}
              Move File
            </Button.Root>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{/if}
