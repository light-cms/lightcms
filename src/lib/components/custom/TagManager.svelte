<script lang="ts">
import X from "@lucide/svelte/icons/x";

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
let newTagInput = $state("");

function addTag() {
	const rawTags = newTagInput
		.split(",")
		.map((t) => t.trim())
		.filter(Boolean);
	if (!rawTags.length) return;

	const uniqueNewTags = rawTags.filter((t) => !tags.includes(t));

	if (uniqueNewTags.length) {
		onTagsChange([...tags, ...uniqueNewTags]);
	}
	newTagInput = "";
}

function removeTag(tagToRemove: string) {
	onTagsChange(tags.filter((t) => t !== tagToRemove));
}

function handleTagKeydown(e: KeyboardEvent) {
	if (e.key === "Enter" || e.key === ",") {
		e.preventDefault();
		addTag();
	}
}
</script>

<div class="grid gap-2 max-w-md">
	<input type="hidden" name={fieldName} value={tags.join(",")} />
	<span class="label-text font-semibold">{label}</span>
	{#if description}<p class="text-xs opacity-70">{description}</p>{/if}
	<div class="card preset-outlined-surface-200-800 p-4 space-y-3">
		<div class="flex flex-wrap items-center gap-2">
			{#each tags as tag}
				<button
					type="button"
					class="chip preset-tonal hover:preset-filled-error-500"
					onclick={() => removeTag(tag)}
					title="Click to remove tag"
				>
					<span>{tag}</span>
					<X class="h-3.5 w-3.5" />
				</button>
			{/each}
			{#if tags.length === 0}
				<span class="text-sm opacity-70">No tags added yet.</span>
			{/if}
		</div>
		<div class="flex items-center gap-2">
			<input
				type="text"
				class="input field-sm"
				{placeholder}
				bind:value={newTagInput}
				onkeydown={handleTagKeydown}
			/>
			<button type="button" class="btn btn-sm preset-tonal shrink-0" onclick={addTag}>Add</button>
		</div>
	</div>
</div>
