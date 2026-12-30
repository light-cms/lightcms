<script lang="ts">
import { onMount } from "svelte";
import EditorWorkspace from "#lib/components/cms/EditorWorkspace.svelte";
import { createLightCmsClient } from "#lib/orpc-client";
import { isUnderscoreFile } from "#lib/schemas/entry";
import { buildEntryUrl } from "#lib/utils/cms-url";
import { stripMarkdownExtension } from "#lib/utils/slug";
import { uploadFile } from "#lib/utils/upload-file";
import type { PageData } from "./$types";

let { data }: { data: PageData } = $props();

let orpcClient: ReturnType<typeof createLightCmsClient> | undefined;
onMount(() => {
	orpcClient = createLightCmsClient();
});

const callAI = async (prompt: string, onChunk: (chunk: string) => void) => {
	if (!orpcClient) {
		orpcClient = createLightCmsClient();
	}
	const stream = await orpcClient.ai.generateContent({ prompt });
	for await (const chunk of stream) {
		onChunk(chunk);
	}
};

const handleFileUpload = (uploadedFile: File) =>
	uploadFile(uploadedFile, {
		selection: data.selection,
	});

const folder = $derived(data.folder ?? "");

function collectionUrl(): string {
	const params = data?.query;
	if (params && params.length > 0) {
		return `/cms/${encodeURIComponent(data.collection.name)}?${params}`;
	}
	return `/cms/${encodeURIComponent(data.collection.name)}`;
}

function getSavedUrl(savedPath: string): string {
	const collectionPath = data.collection.path.replace(/^\/+|\/+$/g, "");
	const cleanPath = savedPath.replace(/^\/+|\/+$/g, "");
	const collectionPrefix =
		collectionPath.length > 0 ? `${collectionPath}/` : "";

	if (collectionPrefix.length === 0 || cleanPath.startsWith(collectionPrefix)) {
		const relative = cleanPath.slice(collectionPrefix.length);
		const lastSlash = relative.lastIndexOf("/");
		const nextFolder = lastSlash === -1 ? "" : relative.slice(0, lastSlash);
		const savedFilename =
			lastSlash === -1 ? relative : relative.slice(lastSlash + 1);
		const savedSlug = stripMarkdownExtension(savedFilename);
		return `${buildEntryUrl(data.collection.name, data.query ?? "", savedSlug, nextFolder)}${window.location.hash}`;
	}

	return `/cms/edit/${cleanPath}${window.location.search}${window.location.hash}`;
}

const file = $derived.by(() => {
	const slug = data.entry?.slug ?? "new-entry";
	const fallbackFilename = `${slug}.md`;
	const existingPath = data.entry?.path?.trim() ?? "";
	let filename = fallbackFilename;
	let path = existingPath;

	if (!data.isNew && existingPath.length > 0) {
		filename = existingPath.split("/").pop() ?? fallbackFilename;
	} else {
		path =
			folder.length > 0
				? `${data.collection.path}/${folder}/${filename}`
				: `${data.collection.path}/${filename}`;
	}

	return {
		path,
		filename,
		sha: data.entry?.sha ?? "",
		isMarkdown: true,
		frontMatter: (data.entry?.frontMatter ?? {}) as Record<string, unknown>,
		body: data.entry?.body ?? "",
		frontMatterFormat: data.entry?.frontMatterFormat,
	};
});

const requiredFields = $derived.by(() => {
	if (isUnderscoreFile(file.filename)) {
		return [];
	}
	return data.collection.fields
		.filter((f) => f.required && f.name !== "body" && f.name !== "slug")
		.map((f) => f.name);
});

const pageTitle = $derived.by(() => {
	if (data.isNew) {
		return `New entry in ${data.collection.label} | LightCMS`;
	}
	const fmTitle = data.entry?.frontMatter?.title;
	if (typeof fmTitle === "string" && fmTitle.trim().length > 0) {
		return `Editing ${fmTitle.trim()} | LightCMS`;
	}
	return `Editing ${data.entry?.slug} | LightCMS`;
});
</script>

<svelte:head>
  <title>{pageTitle}</title>
</svelte:head>

<EditorWorkspace
  {file}
  title={data.isNew ? `New ${data.collection.label}` : undefined}
  repository={data.selection.repository}
  installationId={data.selection.installationId}
  branch={data.selection.branch}
  previewBranch={data.previewBranch}
  isNew={data.isNew}
  {getSavedUrl}
  backUrl={collectionUrl()}
  backTitle={`Back to ${data.collection.label}`}
  canDelete={!data.isNew}
  canMove={!data.isNew}
  {callAI}
  onFileUpload={handleFileUpload}
  {requiredFields}
/>
