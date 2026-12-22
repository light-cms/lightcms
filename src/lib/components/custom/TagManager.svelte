<script lang="ts">
import X from "@lucide/svelte/icons/x";
import { TagsInput } from "@skeletonlabs/skeleton-svelte";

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
</script>

<div class="grid gap-2 max-w-md">
	<input type="hidden" name={fieldName} value={tags.join(",")} />
	<TagsInput
		value={tags}
		onValueChange={(details) => onTagsChange(details.value)}
		delimiter=","
	>
		<TagsInput.Label class="font-semibold">{label}</TagsInput.Label>
		{#if description}<p class="text-xs opacity-70">{description}</p>{/if}
		<TagsInput.Control class="p-2.5">
			<TagsInput.Context>
				{#snippet children(tagsInput)}
					{#each tagsInput().value as value, index (index)}
						<TagsInput.Item {value} {index}>
							<TagsInput.ItemPreview>
								<TagsInput.ItemText>{value}</TagsInput.ItemText>
								<TagsInput.ItemDeleteTrigger aria-label={`Remove ${value}`}>
									<X class="h-3.5 w-3.5" />
								</TagsInput.ItemDeleteTrigger>
							</TagsInput.ItemPreview>
							<TagsInput.ItemInput />
						</TagsInput.Item>
					{/each}
				{/snippet}
			</TagsInput.Context>
			<TagsInput.Input {placeholder} />
		</TagsInput.Control>
		{#if tags.length > 0}
			<TagsInput.ClearTrigger>Clear all</TagsInput.ClearTrigger>
		{/if}
	</TagsInput>
</div>
