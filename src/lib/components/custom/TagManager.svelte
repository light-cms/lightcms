<script lang="ts">
import X from "@lucide/svelte/icons/x";
import { Button, Input, Label } from "bits-ui";

interface Props {
	tags: string[];
	onTagsChange: (tags: string[]) => void;
	fieldName?: string;
	label?: string;
	placeholder?: string;
	description?: string;
}

let {
	tags,
	onTagsChange,
	fieldName = "tags",
	label = "Tags",
	placeholder = "press Enter or comma...",
	description,
}: Props = $props();

let draft = $state("");

function addTag(rawValue: string): void {
	const values = rawValue
		.split(",")
		.map((value) => value.trim())
		.filter((value) => value.length > 0 && !tags.includes(value));

	if (values.length > 0) {
		onTagsChange([...tags, ...values]);
	}

	draft = "";
}

function removeTag(index: number): void {
	onTagsChange(tags.filter((_, i) => i !== index));
}

function handleKeydown(event: KeyboardEvent): void {
	if (event.key === "Enter" || event.key === ",") {
		event.preventDefault();
		addTag(draft);
		return;
	}

	if (event.key === "Backspace" && draft.length === 0 && tags.length > 0) {
		removeTag(tags.length - 1);
	}
}
</script>

<div class="grid gap-2 max-w-md">
  <Input.Root type="hidden" name={fieldName} value={tags.join(",")} />
  <Label.Root for="tags-input" class="font-semibold">{label}</Label.Root>
  {#if description}<p class="text-xs opacity-70">{description}</p>{/if}
  <div class="flex flex-wrap items-center gap-2 p-2.5">
    {#each tags as value, index (value)}
      <span class="inline-flex items-center gap-1">
        <span>{value}</span>
        <Button.Root
          type="button"
          class="btn-icon btn-icon-xs hover:preset-tonal"
          aria-label={`Remove ${value}`}
          onclick={() => removeTag(index)}
        >
          <X class="h-3.5 w-3.5" />
        </Button.Root>
      </span>
    {/each}
    <Input.Root
      id="tags-input"
      bind:value={draft}
      {placeholder}
      onkeydown={handleKeydown}
      onblur={() => addTag(draft)}
      class="input flex-1 border-0 bg-transparent p-0 focus:outline-none"
    />
  </div>
  {#if tags.length > 0}
    <Button.Root
      type="button"
      class="btn btn-xs preset-outlined-surface-200-800 w-fit"
      onclick={() => onTagsChange([])}
    >
      Clear all
    </Button.Root>
  {/if}
</div>
