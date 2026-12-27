<script lang="ts">
import { onMount } from "svelte";
import EditorWorkspace from "#lib/components/cms/EditorWorkspace.svelte";
import { createLightCmsClient } from "#lib/orpc-client";
import { uploadFile } from "#lib/utils/upload-file";
import type { PageData } from "./$types";

let { data }: { data: PageData } = $props();

const file = $derived(data.file);
const query = $derived(data.query);

let orpcClient: ReturnType<typeof createLightCmsClient> | undefined;
onMount(() => {
	orpcClient = createLightCmsClient();
});

const callAI = async (prompt: string, onChunk: (chunk: string) => void) => {
	if (!orpcClient) orpcClient = createLightCmsClient();
	const stream = await orpcClient.ai.generateContent({ prompt });
	for await (const chunk of stream) {
		onChunk(chunk);
	}
};

const handleFileUpload = (uploadedFile: File) =>
	uploadFile(uploadedFile, {
		selection: data.selection,
	});

function getSavedUrl(savedPath: string): string {
	return `/cms/edit/${savedPath}${window.location.search}${window.location.hash}`;
}

function getBackUrl(): string {
	if (!data.parentPath) {
		return `/cms/tree?${query}`;
	}
	return `/cms/tree/${data.parentPath}?${query}`;
}
</script>

<svelte:head>
  <title>Editing {file.filename} | LightCMS</title>
</svelte:head>

<EditorWorkspace
  file={file}
  repository={data.selection.repository}
  installationId={data.selection.installationId}
  branch={data.selection.branch}
  previewBranch={data.previewBranch}
  {getSavedUrl}
  backUrl={getBackUrl()}

  canDelete={true}
  canMove={true}
  {callAI}
  onFileUpload={handleFileUpload}
/>
