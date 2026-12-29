<script lang="ts">
import { Avatar } from "bits-ui";
import { onMount } from "svelte";
import { createLightCmsClient } from "#lib/orpc-client";
import { cn } from "#lib/utils";

interface AvatarUser {
	id?: string | null;
	name?: string | null;
	email?: string | null;
	image?: string | null;
}

interface Props {
	user?: AvatarUser | null;
	class?: string;
	fallbackClass?: string;
}

const avatarRequests = new Map<string, Promise<string | null>>();

function fetchAvatarViaOrpc(userId: string): Promise<string | null> {
	const existing = avatarRequests.get(userId);
	if (existing) {
		return existing;
	}

	const request = createLightCmsClient()
		.user.getAvatar()
		.then((result) => {
			const url = result.avatarUrl?.trim();
			return url && url.length > 0 ? url : null;
		})
		.catch(() => {
			avatarRequests.delete(userId);
			return null;
		});

	avatarRequests.set(userId, request);
	return request;
}

let { user, class: className, fallbackClass }: Props = $props();

let resolvedAvatarUrl = $state<string | null>(null);

const initialAvatarUrl = $derived.by(() => {
	const image = user?.image;
	if (typeof image === "string" && image.trim().length > 0) {
		return image.trim();
	}
	return null;
});

const avatarUrl = $derived(resolvedAvatarUrl ?? initialAvatarUrl);
const avatarAlt = $derived(user?.name ?? user?.email ?? "User avatar");
const fallbackInitial = $derived(
	(user?.name ?? user?.email ?? "U").charAt(0).toUpperCase(),
);

onMount(() => {
	const userId = user?.id;
	if (!userId) {
		return;
	}
	void fetchAvatarViaOrpc(userId).then((url) => {
		if (url) {
			resolvedAvatarUrl = url;
		}
	});
});
</script>

<Avatar.Root
	class={cn(
		"relative flex shrink-0 items-center justify-center overflow-hidden border border-surface-200-800",
		className,
	)}
>
	{#if avatarUrl}
		<Avatar.Image
			src={avatarUrl}
			alt={avatarAlt}
			class="aspect-square size-full object-cover"
		/>
	{/if}
	<Avatar.Fallback
		class={cn(
			"flex size-full items-center justify-center font-bold",
			fallbackClass,
		)}
	>
		{fallbackInitial}
	</Avatar.Fallback>
</Avatar.Root>
