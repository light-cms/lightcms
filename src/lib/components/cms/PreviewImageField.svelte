<script lang="ts">
import ImageIcon from "@lucide/svelte/icons/image";
import LoaderCircle from "@lucide/svelte/icons/loader-circle";
import Maximize from "@lucide/svelte/icons/maximize";
import Trash2 from "@lucide/svelte/icons/trash-2";
import Upload from "@lucide/svelte/icons/upload";
import X from "@lucide/svelte/icons/x";
import { Button, Dialog, Input, Label } from "bits-ui";
import { toast } from "svelte-sonner";
import {
	PREVIEW_IMAGE_KEY,
	type PreviewImageRepoContext,
	resolvePreviewImageCandidates,
} from "#lib/components/cms/frontmatter.types";

interface Props {
	value: string;
	onChange: (nextValue: string) => void;
	onFileUpload?: (file: File) => Promise<string>;
	repoContext?: PreviewImageRepoContext;
}

let { value, onChange, onFileUpload, repoContext }: Props = $props();

let fileInputEl: HTMLInputElement | undefined = $state();
let isUploading = $state(false);
let isDragging = $state(false);
let imageLoadFailed = $state(false);
let failedKey = $state<string | null>(null);
let lightboxOpen = $state(false);
let candidateStep = $state<{ key: string; index: number }>({
	key: "",
	index: 0,
});

const candidates = $derived(resolvePreviewImageCandidates(value, repoContext));
const candidatesKey = $derived(candidates.join("\n"));
const activeCandidateIndex = $derived(
	candidateStep.key === candidatesKey ? candidateStep.index : 0,
);
const previewSrc = $derived(candidates[activeCandidateIndex] ?? null);
const hasValue = $derived(value.trim().length > 0);
const showImagePreview = $derived(
	previewSrc !== null && (!imageLoadFailed || failedKey !== candidatesKey),
);

function resetImageLoadState(): void {
	imageLoadFailed = false;
	failedKey = null;
	candidateStep = { key: "", index: 0 };
}

function isImageCandidate(file: File): boolean {
	if (file.type.startsWith("image/")) {
		return true;
	}
	return /\.(png|jpe?g|gif|webp|svg|avif|ico|bmp|tiff?)$/i.test(file.name);
}

async function handleSelectedFile(file: File): Promise<void> {
	if (!onFileUpload) {
		return;
	}
	if (!isImageCandidate(file)) {
		toast.error("Please select an image file.");
		return;
	}

	isUploading = true;
	try {
		const uploadedUrl = await onFileUpload(file);
		resetImageLoadState();
		onChange(uploadedUrl);
		toast.success("Preview image uploaded");
	} catch (cause) {
		const message =
			cause instanceof Error && cause.message.trim().length > 0
				? cause.message
				: "Could not upload preview image.";
		toast.error(message);
	} finally {
		isUploading = false;
	}
}

function handleFileInputChange(event: Event): void {
	const input = event.currentTarget as HTMLInputElement;
	const file = input.files?.[0];
	input.value = "";
	if (!file) {
		return;
	}
	void handleSelectedFile(file);
}

function handleUrlInput(event: Event): void {
	const input = event.currentTarget as HTMLInputElement;
	resetImageLoadState();
	onChange(input.value);
}

function handleClear(): void {
	resetImageLoadState();
	lightboxOpen = false;
	onChange("");
}

function handleDragOver(event: DragEvent): void {
	if (!onFileUpload) {
		return;
	}
	event.preventDefault();
	isDragging = true;
}

function handleDragLeave(): void {
	isDragging = false;
}

function handleDrop(event: DragEvent): void {
	if (!onFileUpload) {
		return;
	}
	event.preventDefault();
	isDragging = false;
	const file = event.dataTransfer?.files?.[0];
	if (!file) {
		return;
	}
	void handleSelectedFile(file);
}

function handleImageError(): void {
	if (activeCandidateIndex + 1 < candidates.length) {
		candidateStep = {
			key: candidatesKey,
			index: activeCandidateIndex + 1,
		};
		return;
	}
	imageLoadFailed = true;
	failedKey = candidatesKey;
}
</script>

<div class="space-y-3 font-sans">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <ImageIcon size={14} class="text-primary-600-400" aria-hidden="true" />
      <span class="text-xs font-bold tracking-wider uppercase text-surface-700-300">
        Preview Image
      </span>
    </div>
    <span class="font-mono text-[11px] text-surface-700-300">frontmatter.{PREVIEW_IMAGE_KEY}</span>
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-[200px_1fr] sm:items-start">
    <div
      role="region"
      aria-label="Preview image thumbnail"
      ondragover={handleDragOver}
      ondragleave={handleDragLeave}
      ondrop={handleDrop}
      class="group relative aspect-video w-full overflow-hidden rounded-xl border bg-surface-200-800/30 transition-colors {isDragging
        ? 'border-primary-500 ring-2 ring-primary-500/30'
        : 'border-surface-200-800'}"
    >
      {#if isUploading}
        <div
          class="flex size-full flex-col items-center justify-center gap-2 p-3 text-center text-xs text-surface-700-300"
        >
          <LoaderCircle size={20} class="animate-spin text-primary-600-400" aria-hidden="true" />
          <span>Uploading image...</span>
        </div>
      {:else if showImagePreview && previewSrc}
        <img
          src={previewSrc}
          alt="Post preview"
          class="size-full object-cover"
          onerror={handleImageError}
        />
        <Button.Root
          type="button"
          onclick={() => (lightboxOpen = true)}
          aria-label="Inspect full size preview image"
          title="Inspect full size preview image"
          class="btn-icon btn-icon-sm absolute right-2 bottom-2 cursor-pointer bg-surface-50-950/85 text-surface-950-50 opacity-0 shadow-xs backdrop-blur-xs transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:preset-tonal"
        >
          <Maximize size={13} aria-hidden="true" />
        </Button.Root>
      {:else if hasValue}
        <div
          class="flex size-full flex-col items-center justify-center gap-1.5 p-3 text-center text-xs text-surface-700-300"
        >
          <ImageIcon size={20} class="opacity-60" aria-hidden="true" />
          <span>Preview unavailable for this URL</span>
        </div>
      {:else}
        <div
          class="flex size-full flex-col items-center justify-center gap-1.5 p-3 text-center text-xs text-surface-700-300"
        >
          <ImageIcon size={20} class="opacity-60" aria-hidden="true" />
          <span>No preview image</span>
        </div>
      {/if}
    </div>
    <div class="min-w-0 space-y-2.5">
      <div class="space-y-1">
        <Label.Root
          for="preview-image-url"
          class="label-text block font-semibold text-surface-950-50"
        >
          Image URL or path
        </Label.Root>
        <Input.Root
          id="preview-image-url"
          type="text"
          {value}
          oninput={handleUrlInput}
          placeholder="https://... or /images/cover.webp"
          class="input field-xs h-9 w-full font-mono"
        />
      </div>

      <div class="flex flex-wrap items-center gap-2">
        {#if onFileUpload}
          <input
            {@attach (node) => {
              fileInputEl = node;
              return () => {
                fileInputEl = undefined;
              };
            }}
            type="file"
            accept="image/*"
            class="hidden"
            onchange={handleFileInputChange}
          />
          <Button.Root
            type="button"
            disabled={isUploading}
            onclick={() => fileInputEl?.click()}
            class="btn btn-sm preset-outlined-surface-200-800 h-9 cursor-pointer gap-1.5 text-xs font-semibold hover:preset-tonal disabled:cursor-not-allowed"
          >
            <Upload size={14} aria-hidden="true" />
            <span>
              {#if hasValue}
                Replace image
              {:else}
                Upload image
              {/if}
            </span>
          </Button.Root>
        {/if}

        {#if hasValue}
          <Button.Root
            type="button"
            disabled={isUploading}
            onclick={handleClear}
            class="btn btn-sm hover:preset-tonal-error h-9 cursor-pointer gap-1.5 text-xs font-semibold text-surface-700-300 hover:text-error-500 disabled:cursor-not-allowed"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Remove</span>
          </Button.Root>
        {/if}
      </div>
    </div>
  </div>
</div>

{#if showImagePreview && previewSrc}
  <Dialog.Root bind:open={lightboxOpen}>
    <Dialog.Portal>
      <Dialog.Overlay
        class="fixed inset-0 z-50 bg-surface-50-950/70 backdrop-blur-xs transition-opacity"
      />
      <Dialog.Content
        class="card bg-surface-50-950 border border-surface-200-800 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 space-y-3 p-4 shadow-xl outline-none"
      >
        <header class="flex items-start justify-between gap-4">
          <div class="min-w-0 space-y-0.5">
            <Dialog.Title class="text-sm font-bold text-surface-950-50">Preview Image</Dialog.Title>
            <Dialog.Description class="truncate font-mono text-xs text-surface-700-300">
              {value.trim()}
            </Dialog.Description>
          </div>
          <Dialog.Close
            class="btn-icon btn-icon-sm shrink-0 cursor-pointer hover:preset-tonal"
            aria-label="Close preview"
          >
            <X size={16} aria-hidden="true" />
          </Dialog.Close>
        </header>
        <div class="overflow-hidden rounded-xl border border-surface-200-800 bg-surface-200-800/30">
          <img
            src={previewSrc}
            alt="Full size post preview"
            class="max-h-[75dvh] w-full object-contain"
          />
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{/if}
