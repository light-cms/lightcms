<script lang="ts">
import ArrowUp from "@lucide/svelte/icons/arrow-up";
import PenLine from "@lucide/svelte/icons/pen-line";
import { Input } from "bits-ui";
import { Button } from "#lib/components/ui/button/index";
import MicButton from "../../../../harper/MicButton.svelte";

interface Props {
	value: string;
	onSubmit: () => void;
	inputRef?: HTMLInputElement | null;
	hasSelection?: boolean;
}

let {
	value = $bindable(""),
	onSubmit,
	inputRef = $bindable(null),
	hasSelection = false,
}: Props = $props();

const appendTranscript = (text: string) => {
	const clean = text.trim();
	if (clean.length === 0) return;

	if (value.length > 0 && !value.endsWith(" ")) {
		value = `${value} ${clean}`;
	} else {
		value = `${value}${clean}`;
	}
	inputRef?.focus();
};
</script>

<form
  class="flex items-center gap-2 px-3 py-2.5"
  onsubmit={(event) => {
    event.preventDefault();
    onSubmit();
  }}
>
  <div
    class="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
    aria-hidden="true"
  >
    <PenLine class="size-3.5" />
  </div>

  <Input.Root
    type="text"
    bind:value
    bind:ref={inputRef}
    placeholder={hasSelection ? "Describe the edit..." : "Describe what to write..."}
    aria-label={hasSelection ? "Edit instruction" : "Writing prompt"}
    class="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
  />

  <MicButton
    onTranscript={appendTranscript}
    class="size-6 text-muted-foreground hover:text-foreground"
  />

  <Button
    type="submit"
    size="icon-xs"
    aria-label="Submit prompt"
    disabled={!value.trim()}
    class="size-6 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-30 disabled:bg-muted disabled:text-muted-foreground transition-colors"
  >
    <ArrowUp class="size-3.5" aria-hidden="true" />
  </Button>
</form>
