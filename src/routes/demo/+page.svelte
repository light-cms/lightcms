<script lang="ts">
import EditorWorkspace from "#lib/components/cms/EditorWorkspace.svelte";
import { createLightCmsClient } from "#lib/orpc-client";
import { convertImageToWebp } from "#lib/utils/image-convert";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();

async function readFileAsDataUrl(file: File): Promise<string> {
	const preparedFile = await convertImageToWebp(file);
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () =>
			reject(reader.error ?? new Error("Could not read file."));
		reader.readAsDataURL(preparedFile);
	});
}

let orpcClient: ReturnType<typeof createLightCmsClient> | undefined;

const callAI = async (prompt: string, onChunk: (chunk: string) => void) => {
	try {
		if (!orpcClient) {
			orpcClient = createLightCmsClient();
		}
		const stream = await orpcClient.ai.generateContent({ prompt });
		for await (const chunk of stream) {
			onChunk(chunk);
		}
	} catch {
		const sample =
			"Sample offline response: an editor reviews drafts for clear wording, accurate details, and consistent formatting before publishing.";
		const words = sample.split(" ");
		for (const word of words) {
			await new Promise((resolve) => setTimeout(resolve, 40));
			onChunk(`${word} `);
		}
	}
};
</script>

<EditorWorkspace
  file={data.file}
  repository={data.repository}
  branch={data.branch}
  backUrl="/"
  backTitle="Back to home"
  reloadOnSave={false}
  savedMessage="Not Saved (demo only)"
  onFileUpload={readFileAsDataUrl}
  {callAI}
/>
