<script lang="ts">
import ImageIcon from "@lucide/svelte/icons/image";
import LoaderCircle from "@lucide/svelte/icons/loader-circle";
import Trash2 from "@lucide/svelte/icons/trash-2";
import Upload from "@lucide/svelte/icons/upload";
import { toast } from "svelte-sonner";
import { resolvePreviewImageSrc } from "#lib/components/cms/frontmatter.types";

interface Props {
	value: string;
	onChange: (nextValue: string) => void;
	onFileUpload?: (file: File) => Promise<string>;
}

let { value, onChange, onFileUpload }: Props = $props();

let fileInputEl: HTMLInputElement | undefined = $state();
let isUploading = $state(false);
let isDragging = $state(false);
let imageLoadFailed = $state(false);
let failedSrc = $state<string | null>(null);

const previewSrc = $derived(resolvePreviewImageSrc(value));
const hasValue = $derived(value.trim().length > 0);
const showImagePreview = $derived(
	previewSrc !== null && (!imageLoadFailed || failedSrc !== previewSrc),
);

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
		imageLoadFailed = false;
		failedSrc = null;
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
	imageLoadFailed = false;
	failedSrc = null;
	onChange(input.value);
}

function handleClear(): void {
	imageLoadFailed = false;
	failedSrc = null;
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
	imageLoadFailed = true;
	failedSrc = previewSrc;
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
    <span class="font-mono text-[11px] text-surface-700-300">
      frontmatter.image
    </span>
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-[200px_1fr] sm:items-start">
    <!-- Thumbnail Preview / Dropzone -->
    <div
      role="region"
      aria-label="Preview image thumbnail"
      ondragover={handleDragOver}
      ondragleave={handleDragLeave}
      ondrop={handleDrop}
      class="relative aspect-video w-full overflow-hidden rounded-xl border bg-surface-200-800/30 transition-colors {isDragging
        ? 'border-primary-500 ring-2 ring-primary-500/30'
        : 'border-surface-200-800'}"
    >
      {#if isUploading}
        <div class="flex size-full flex-col items-center justify-center gap-2 p-3 text-center text-xs text-surface-700-300">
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
      {:else if hasValue}
        <div class="flex size-full flex-col items-center justify-center gap-1.5 p-3 text-center text-xs text-surface-700-300">
          <ImageIcon size={20} class="opacity-60" aria-hidden="true" />
          <span>Preview unavailable for this URL</span>
        </div>
      {:else}
        <div class="flex size-full flex-col items-center justify-center gap-1.5 p-3 text-center text-xs text-surface-700-300">
          <ImageIcon size={20} class="opacity-60" aria-hidden="true" />
          <span>No preview image</span>
        </div>
      {/if}
    </div>

    <!-- URL Input & Upload Controls -->
    <div class="min-w-0 space-y-2.5">
      <div class="space-y-1">
        <label for="preview-image-url" class="label-text block font-semibold text-surface-950-50">
          Image URL or path
        </label>
        <input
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
            bind:this={fileInputEl}
            type="file"
            accept="image/*"
            class="hidden"
            onchange={handleFileInputChange}
          />
          <button
            type="button"
            disabled={isUploading}
            onclick={() => fileInputEl?.click()}
            class="btn btn-sm preset-outlined-surface-200-800 h-9 gap-1.5 text-xs font-semibold hover:preset-tonal"
          >
            <Upload size={14} aria-hidden="true" />
            <span>
              {#if hasValue}
                Replace image
              {:else}
                Upload image
              {/if}
            </span>
          </button>
        {/if}

        {#if hasValue}
          <button
            type="button"
            disabled={isUploading}
            onclick={handleClear}
            class="btn btn-sm hover:preset-tonal-error h-9 gap-1.5 text-xs font-semibold text-surface-700-300 hover:text-error-500"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Remove</span>
          </button>
        {/if}
      </div>

      <p class="text-[11px] leading-relaxed text-surface-700-300">
        Upload or drop an image to convert it to WebP and save it to <span class="font-mono">static/images</span>, or paste an existing URL.
      </p>
    </div>
  </div>
</div>
