<script lang="ts">
import { Avatar } from "./index";

let {
	src = "https://example.com/avatar.png",
	alt = "User avatar",
	fallbackText = "AB",
}: {
	src?: string;
	alt?: string;
	fallbackText?: string;
} = $props();
</script>

<Avatar.Root>
  <Avatar.Image {src} {alt} />
  <Avatar.Fallback class="custom-fallback">{fallbackText}</Avatar.Fallback>
</Avatar.Root>
