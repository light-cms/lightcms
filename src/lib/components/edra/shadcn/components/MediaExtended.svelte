<script lang="ts">
import type { NodeViewProps } from "@tiptap/core";
import { Input, Label } from "bits-ui";
import { onMount, type Snippet } from "svelte";
import { Button } from "#lib/components/ui/button";
import { cn } from "#lib/utils";
import strings from "../../strings";
import { NodeViewWrapper } from "../../tiptap";
import { duplicateContent } from "../../utils";
import MediaToolbar from "./media/MediaToolbar.svelte";
import { useMediaResize } from "./media/resize.svelte";

interface MediaExtendedProps extends NodeViewProps {
	children: Snippet<[]>;
	mediaRef?: HTMLElement;
}

let {
	node,
	editor,
	selected,
	deleteNode,
	updateAttributes,
	children,
	mediaRef = $bindable(),
}: MediaExtendedProps = $props();

let nodeRef = $state<HTMLElement | null>(null);
let altTextInput = $state<HTMLInputElement | null>(null);
let openedMore = $state(false);
let altTextEditing = $state(false);
let altTextValue = $state("");

const resize = useMediaResize({
	getMediaElement: () => mediaRef,
	getContainerElement: () => nodeRef?.parentElement,
	onWidthChange: (widthPercent) =>
		updateAttributes({ width: `${widthPercent}%` }),
});

onMount(() => {
	nodeRef = document.getElementById("resizable-container-media");
});

function handleCaption() {
	const title = node.attrs.title;
	if (title === null || String(title).trim() === "") {
		updateAttributes({ title: strings.extension.media.captionPlaceholder });
	}
}

function handleTitleChange(event: Event) {
	updateAttributes({ title: (event.target as HTMLInputElement).value });
}

function handleAltText() {
	if (altTextEditing) {
		altTextEditing = false;
		return;
	}

	if (typeof node.attrs.alt === "string") {
		altTextValue = node.attrs.alt;
	} else {
		altTextValue = "";
	}
	altTextEditing = true;
	requestAnimationFrame(() => {
		altTextInput?.focus();
	});
}

function handleAltTextChange() {
	updateAttributes({ alt: altTextValue });
}

function handleAltTextKeydown(event: KeyboardEvent) {
	if (event.key === "Enter" || event.key === "Escape") {
		event.preventDefault();
		handleAltTextChange();
		altTextEditing = false;
	}
}
</script>

<NodeViewWrapper
  id="resizable-container-media"
  class={cn(
    "relative my-4! flex flex-col rounded-md border border-transparent",
    selected && "is-media-selected",
    node.attrs.align === "left" && "left-0 translate-x-0",
    node.attrs.align === "center" && "left-1/2 -translate-x-1/2",
    node.attrs.align === "right" && "left-full -translate-x-full",
  )}
  style={`width: ${node.attrs.width}`}
>
  <div class="group relative flex flex-col rounded-md">
    <div class="relative">
      {@render children()}
      {#if editor.isEditable}
        <Button
          variant="ghost"
          tabindex={0}
          aria-label={strings.extension.media.resizeLeft}
          class="absolute inset-y-0 z-20 flex w-5 cursor-col-resize items-center justify-start p-2"
          style="left: 0px"
          onmousedown={(event: MouseEvent) => resize.start(event.clientX, "left")}
          ontouchstart={(event: TouchEvent) => {
            const touch = event.touches[0];
            if (touch) resize.start(touch.clientX, "left");
          }}
        >
          <div
            class="z-20 h-16 w-1 rounded-xl border bg-muted opacity-0 transition-all group-hover:opacity-100"
          ></div>
        </Button>

        <Button
          variant="ghost"
          tabindex={0}
          aria-label={strings.extension.media.resizeRight}
          class="absolute inset-y-0 z-20 flex w-5 cursor-col-resize items-center justify-end p-2"
          style="right: 0px"
          onmousedown={(event: MouseEvent) => resize.start(event.clientX, "right")}
          ontouchstart={(event: TouchEvent) => {
            const touch = event.touches[0];
            if (touch) resize.start(touch.clientX, "right");
          }}
        >
          <div
            class="z-20 h-16 w-1 rounded-xl border bg-muted opacity-0 transition-all group-hover:opacity-100"
          ></div>
        </Button>
      {/if}
    </div>
    {#if node.attrs.title !== null && node.attrs.title.trim() !== ""}
      <Input.Root
        value={node.attrs.title}
        type="text"
        aria-label={strings.extension.media.caption}
        class="my-1 w-full bg-transparent text-center text-sm text-muted-foreground outline-none"
        onchange={handleTitleChange}
      />
    {/if}
    {#if editor.isEditable}
      <MediaToolbar
        align={node.attrs.align}
        href={node.attrs.href}
        bind:opened={openedMore}
        resizing={resize.resizing}
        showAltText={node.type.name === "image"}
        onAlign={(align) => updateAttributes({ align })}
        onAltText={handleAltText}
        onCaption={handleCaption}
        onDuplicate={() => duplicateContent(editor, node)}
        onFullscreen={() => updateAttributes({ width: "100%" })}
        onDelete={deleteNode}
        onLink={(href) => updateAttributes({ href })}
      />
      {#if editor.isEditable && node.type.name === "image" && altTextEditing}
        <div class="space-y-1.5 px-1 py-2">
          <Label.Root class="label block space-y-1 text-xs font-semibold text-foreground">
            <span class="label-text">{strings.extension.media.altText}</span>
            <Input.Root
              bind:ref={altTextInput}
              type="text"
              class="input w-full text-sm font-normal"
              bind:value={altTextValue}
              placeholder={strings.extension.media.altTextPlaceholder}
              oninput={handleAltTextChange}
              onchange={handleAltTextChange}
              onkeydown={handleAltTextKeydown}
            />
          </Label.Root>
          <p class="text-xs font-normal text-muted-foreground">
            {strings.extension.media.altTextHint}
          </p>
        </div>
      {/if}
    {/if}
  </div>
</NodeViewWrapper>
