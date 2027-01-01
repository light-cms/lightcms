<script lang="ts">
import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
import Check from "@lucide/svelte/icons/check";
import ChevronDown from "@lucide/svelte/icons/chevron-down";
import CircleAlert from "@lucide/svelte/icons/circle-alert";
import FileText from "@lucide/svelte/icons/file-text";
import FolderOpen from "@lucide/svelte/icons/folder-open";
import FolderPlus from "@lucide/svelte/icons/folder-plus";
import GitBranch from "@lucide/svelte/icons/git-branch";
import GitFork from "@lucide/svelte/icons/git-fork";
import Layers from "@lucide/svelte/icons/layers";
import LayoutTemplate from "@lucide/svelte/icons/layout-template";
import Settings from "@lucide/svelte/icons/settings";
import { Button, Label, Select } from "bits-ui";
import { onMount } from "svelte";
import { toast } from "svelte-sonner";
import {
	CreateBranchDialog,
	CreateFolderDialog,
	TemplateDrawer,
} from "#lib/components/custom";
import { createLightCmsClient } from "#lib/orpc-client";
import { assertCollectionName } from "#lib/utils/collection-name";
import { createCmsTools, registerWebMcpTools } from "#lib/webmcp";
import { goto, refreshAll } from "$app/navigation";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();

let _selectingRepository = $state(false);
let _selectingBranch = $state(false);
let _createFolderOpen = $state(false);
let _createBranchOpen = $state(false);
let _templatesOpen = $state(false);

const _collections = $derived(data.collections);
const repositories = $derived(data.repositories);
const _installations = $derived(data.installations);
const _repositoryWarnings = $derived(data.repositoryWarnings);
const _collectionCount = $derived(_collections.length);
const _repositoryCount = $derived(repositories.length);
const _installationCount = $derived(_installations.length);
const query = $derived(data.query ?? "");
async function createCollection(name: string) {
	if (!data.selection) {
		throw new Error("No repository selected.");
	}
	const cleanName = assertCollectionName(name);
	const client = createLightCmsClient();
	await client.cms.createFolder({
		installationId: data.selection.installationId,
		repository: data.selection.repository,
		branch: data.selection.branch ?? undefined,
		targetPath: "",
		name: cleanName,
	});
	toast.success(`Created collection "${cleanName}"`);
	await goto(`/cms/${encodeURIComponent(cleanName)}?${query}`, {
		refreshAll: true,
	});
}
const branches = $derived(data.branches ?? []);
const defaultBranch = $derived(data.defaultBranch ?? "");
const activeBranch = $derived(data.selection?.branch ?? defaultBranch);
const selectedRepositoryValue = $derived(
	data.selection
		? `${data.selection.installationId}:${data.selection.repository}`
		: "",
);
const repositoryItems = $derived(
	repositories.map(
		(repository: {
			installationId: any;
			fullName: any;
			accountLogin: any;
		}) => ({
			value: `${repository.installationId}:${repository.fullName}`,
			label: `${repository.fullName} (${repository.accountLogin})`,
		}),
	),
);
const selectedRepositoryLabel = $derived.by(() => {
	if (_selectingRepository) {
		return "Opening repository...";
	}
	const match = repositoryItems.find(
		(item: { value: string }) => item.value === selectedRepositoryValue,
	);
	if (match) {
		return match.label;
	}
	return "Select a GitHub Repository";
});
const branchItems = $derived(
	branches.length === 0
		? [
				{
					value: activeBranch,
					label: activeBranch || "main",
				},
			]
		: branches.map((branch: { name: any; isDefault: any }) => ({
				value: branch.name,
				label: branch.isDefault ? `${branch.name} (default)` : branch.name,
			})),
);
const selectedBranchLabel = $derived.by(() => {
	const match = branchItems.find(
		(item: { value: any }) => item.value === activeBranch,
	);
	if (match) {
		return match.label;
	}
	return activeBranch || "default branch";
});

function _selectRepository(value: string) {
	if (!value) return;
	const separator = value.indexOf(":");
	const installationId = Number(value.slice(0, separator));
	const repositoryName = value.slice(separator + 1);
	const repository = repositories.find(
		(item: { installationId: number; fullName: string }) =>
			item.installationId === installationId &&
			item.fullName === repositoryName,
	);
	if (!repository) return;
	const query = new URLSearchParams({
		installation: String(repository.installationId),
		repository: repository.fullName,
	});
	if (repository.defaultBranch) query.set("branch", repository.defaultBranch);
	_selectingRepository = true;
	void goto(`/cms?${query}`);
}

function _selectBranch(targetBranch: string) {
	if (!data.selection) return;
	if (!targetBranch) return;
	if (targetBranch === data.selection.branch) return;
	const query = new URLSearchParams({
		installation: String(data.selection.installationId),
		repository: data.selection.repository,
		branch: targetBranch,
	});
	_selectingBranch = true;
	void goto(`/cms?${query}`, { refreshAll: true });
}

async function _onBranchCreated(branchName: string) {
	toast.success(`Created branch "${branchName}"`);
	await refreshAll();
	if (data.selection) {
		const query = new URLSearchParams({
			installation: String(data.selection.installationId),
			repository: data.selection.repository,
			branch: branchName,
		});
		_selectingBranch = true;
		await goto(`/cms?${query}`, { refreshAll: true });
	}
	_selectingBranch = false;
}

onMount(() => {
	return registerWebMcpTools(
		createCmsTools({
			getState: () => ({
				authenticated: true,
				selection: data.selection ?? null,
				repositories,
				branches,
				defaultBranch,
				collections: _collections,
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
  <title>CMS Workspace | LightCMS</title>
</svelte:head>

<div class="space-y-10">
  <header
    class="flex flex-col gap-6 border-b border-surface-200-800 pb-8 md:flex-row md:items-end md:justify-between"
  >
    <div class="space-y-2">
      <h1
        class="text-3xl font-black tracking-tight text-surface-950-50 sm:text-4xl"
      >
        Publishing Console
      </h1>
      <Button.Root
        type="button"
        class="btn btn-sm group rounded-lg border border-dashed border-primary-500/40 bg-primary-500/5 px-3.5 py-2 text-xs font-semibold hover:border-primary-500 hover:bg-primary-500/10"
        onclick={() => (_templatesOpen = true)}
      >
        <LayoutTemplate size={14} class="text-primary-500" aria-hidden="true" />
        <span>Start from a template</span>
        <ArrowUpRight
          size={14}
          class="text-surface-700-300 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Button.Root>
    </div>
    <div class="flex items-center gap-3">
      {#if data.selection}
        <a
          href={`/cms/tree?${query}`}
          class="btn btn-sm preset-outlined-surface-200-800 rounded-full gap-1.5 text-xs font-semibold hover:preset-tonal shadow-xs"
        >
          <FolderOpen size={14} class="text-primary-500" /> Repository Files
        </a>
        <Button.Root
          type="button"
          class="btn btn-sm preset-outlined-surface-200-800 rounded-full gap-1.5 text-xs font-semibold hover:preset-tonal"
          onclick={() => (_createFolderOpen = true)}
        >
          <FolderPlus size={14} /> New Folder
        </Button.Root>
      {/if}
      <div
        class="badge preset-outlined-surface-200-800 gap-2 px-4 py-2 text-xs font-bold shadow-xs"
      >
        <Layers size={16} class="text-primary-500" />
        <span class="opacity-70">Collections:</span>
        <span>{_collectionCount}</span>
      </div>
    </div>
  </header>
  <div
    class="card preset-outlined-surface-200-800 bg-surface-100-900 rounded-2xl p-6 shadow-sm transition-shadow duration-300 hover:shadow-md"
  >
    <div
      class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
    >
      <div class="flex-1 min-w-0 max-w-2xl space-y-2">
        <Label.Root
          class="label-text block font-bold uppercase tracking-wider text-surface-700-300"
          for="repo-select"
        >
          Active Repository
        </Label.Root>
        <Select.Root
          type="single"
          items={repositoryItems}
          value={selectedRepositoryValue}
          onValueChange={_selectRepository}
          disabled={_selectingRepository}
        >
          <Select.Trigger
            id="repo-select"
            aria-label="Active Repository"
            aria-busy={_selectingRepository}
            class="select flex w-full items-center justify-between gap-2 rounded-xl py-2.5 pr-3 pl-3 text-left font-semibold"
          >
            <span class="truncate">{selectedRepositoryLabel}</span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              class="shrink-0 text-surface-700-300"
            />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              sideOffset={6}
              class="card bg-surface-50-950 border border-surface-200-800 z-50 max-h-80 w-(--bits-select-anchor-width) min-w-(--bits-select-anchor-width) overflow-y-auto p-1 shadow-xl outline-none"
            >
              <Select.Viewport class="space-y-0.5">
                {#each repositoryItems as item (item.value)}
                  <Select.Item
                    value={item.value}
                    label={item.label}
                    class="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold outline-none select-none data-highlighted:preset-tonal data-selected:preset-tonal-primary"
                  >
                    {#snippet children({ selected })}
                      <span class="truncate">{item.label}</span>
                      {#if selected}
                        <Check
                          size={14}
                          class="shrink-0 text-primary-500"
                          aria-hidden="true"
                        />
                      {/if}
                    {/snippet}
                  </Select.Item>
                {/each}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>
      <Button.Root
        class="btn preset-tonal font-semibold text-xs py-2.5 px-4 shadow-xs shrink-0"
        href="/github/install"
      >
        <Settings size={14} /> Install on GitHub
      </Button.Root>
    </div>
    {#if data.selection}
      <div
        class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs font-semibold text-surface-700-300 border-t pt-4 border-surface-200-800"
      >
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <div class="flex items-center gap-1.5 shrink-0">
            <GitBranch size={14} class="text-primary-500" />
            <span>Branch:</span>
          </div>
          <div class="flex-1 min-w-48 max-w-sm">
            <Select.Root
              type="single"
              items={branchItems}
              value={activeBranch}
              onValueChange={_selectBranch}
              disabled={_selectingBranch || branches.length === 0}
            >
              <Select.Trigger
                aria-label="Branch"
                aria-busy={_selectingBranch}
                class="select field-xs flex w-full items-center justify-between gap-2 rounded-lg py-1.5 pr-2.5 pl-2.5 text-left font-mono font-semibold"
              >
                <span class="truncate">{selectedBranchLabel}</span>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  class="shrink-0 text-surface-700-300"
                />
              </Select.Trigger>
              <Select.Portal>
                <Select.Content
                  sideOffset={6}
                  class="card bg-surface-50-950 border border-surface-200-800 z-50 max-h-72 w-(--bits-select-anchor-width) min-w-(--bits-select-anchor-width) overflow-y-auto p-1 shadow-xl outline-none"
                >
                  <Select.Viewport class="space-y-0.5">
                    {#each branchItems as item (item.value)}
                      <Select.Item
                        value={item.value}
                        label={item.label}
                        class="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold outline-none select-none data-highlighted:preset-tonal data-selected:preset-tonal-primary"
                      >
                        {#snippet children({ selected })}
                          <span class="truncate">{item.label}</span>
                          {#if selected}
                            <Check
                              size={13}
                              class="shrink-0 text-primary-500"
                              aria-hidden="true"
                            />
                          {/if}
                        {/snippet}
                      </Select.Item>
                    {/each}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </div>
          <Button.Root
            type="button"
            class="btn btn-sm preset-outlined-surface-200-800 h-7 gap-1 text-[11px] font-semibold hover:preset-tonal"
            onclick={() => (_createBranchOpen = true)}
            disabled={!data.selection.installationId}
          >
            <GitFork size={12} /> New branch
          </Button.Root>
        </div>
        <Button.Root
          href={`/cms/tree?${query}`}
          class="btn btn-sm preset-filled gap-2 text-xs font-bold shadow-xs shrink-0"
        >
          <FolderOpen size={14} aria-hidden="true" /> Browse Repository
        </Button.Root>
      </div>
    {/if}
  </div>

  {#if _repositoryWarnings.length > 0}
    <aside
      class="card preset-tonal-warning border border-warning-300-700 rounded-2xl p-4 shadow-sm"
      role="status"
    >
      <div class="flex items-start gap-3">
        <CircleAlert class="mt-0.5 shrink-0 text-warning-600-400" size={20} />
        <div>
          <p class="font-bold">GitHub error</p>
          {#each _repositoryWarnings as warning}
            <p class="mt-1 text-sm opacity-90">{warning}</p>
          {/each}
          <a
            class="anchor mt-2.5 inline-flex items-center gap-1 text-sm font-semibold"
            href="/github/install"
          >
            Review GitHub access
          </a>
        </div>
      </div>
    </aside>
  {/if}

  {#if !data.selection}
    <div
      class="card border border-dashed border-surface-300-700 bg-surface-100-900/50 rounded-2xl flex flex-col items-center justify-center px-6 py-16 text-center shadow-xs"
    >
      <div
        class="grid size-16 place-items-center rounded-2xl preset-tonal-primary shadow-inner"
      >
        <FolderOpen size={30} />
      </div>
      <h2 class="mt-5 text-xl font-bold text-surface-950-50">
        {#if _installationCount === 0}
          Install the GitHub App
        {:else}
          Pick a repository
        {/if}
      </h2>
      <p
        class="mx-auto mt-2 max-w-lg text-sm text-surface-700-300 leading-relaxed"
      >
        {#if _installationCount === 0}
          Link LightCMS to your GitHub account to grant repository access. You
          can change which repositories LightCMS can access at any time.
        {:else}
          Choose a repository from the dropdown above.
        {/if}
      </p>
      {#if _installationCount === 0 || _repositoryCount === 0}
        <a
          class="btn preset-filled-primary-500 mt-6 rounded-xl px-4 py-2.5 text-sm font-bold shadow-xs"
          href="/github/install"
        >
          {#if _installationCount === 0}
            Connect to GitHub
          {:else}
            Review repository access
          {/if}
        </a>
      {/if}
    </div>
  {:else}
    <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {#each _collections as collection}
        <a
          href={collection.href}
          class="card preset-outlined-surface-200-800 bg-surface-100-900 group relative rounded-2xl p-6 flex flex-col justify-between min-h-60 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-primary-500/40"
        >
          <div class="space-y-4">
            <div class="flex items-start justify-between">
              <div
                class="flex size-11 items-center justify-center rounded-xl preset-tonal-primary transition-all duration-300 group-hover:preset-filled-primary-500 group-hover:shadow-lg group-hover:shadow-primary-500/25"
              >
                <FolderOpen size={20} />
              </div>
              <ArrowUpRight
                class="text-surface-700-300 transition-all duration-200 group-hover:text-primary-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                size={18}
              />
            </div>
            <div class="space-y-1.5">
              <h2
                class="text-lg font-bold text-surface-950-50 group-hover:text-primary-600-400 transition-colors"
              >
                {collection.label}
              </h2>
              <p
                class="flex items-center gap-1.5 font-mono text-[10px] text-surface-700-300"
              >
                <FileText size={12} class="text-primary-500 shrink-0" />
                <span class="truncate">{collection.path}</span>
              </p>
            </div>
          </div>
          <div
            class="mt-6 flex flex-wrap gap-1.5 border-t border-surface-200-800 pt-4"
          >
            {#each collection.fields.slice(0, 3) as field}
              <span
                class="badge preset-outlined-surface-200-800 bg-surface-50-950 text-[10px] font-semibold"
              >
                {field.label ?? field.name}
              </span>
            {/each}
            {#if collection.fields.length > 3}
              <span class="badge preset-tonal-primary text-[10px] font-bold">
                +{collection.fields.length - 3}
              </span>
            {/if}
          </div>
        </a>
      {/each}
    </div>
  {/if}
</div>

<TemplateDrawer bind:open={_templatesOpen} templates={data.templates} />

<CreateFolderDialog
  bind:open={_createFolderOpen}
  targetPath=""
  title="New Content Folder"
  description="Create a new collection folder at the repository root"
  onCreate={createCollection}
/>

{#if data.selection}
  <CreateBranchDialog
    bind:open={_createBranchOpen}
    installationId={data.selection.installationId}
    repository={data.selection.repository}
    {branches}
    {activeBranch}
    {defaultBranch}
    onCreated={_onBranchCreated}
  />
{/if}
