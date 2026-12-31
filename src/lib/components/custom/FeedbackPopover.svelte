<script lang="ts">
import Check from "@lucide/svelte/icons/check";
import MessageSquare from "@lucide/svelte/icons/message-square";
import Send from "@lucide/svelte/icons/send";
import XIcon from "@lucide/svelte/icons/x";
import { Button } from "bits-ui";
import { Label } from "#lib/components/ui/label";
import {
	Popover,
	PopoverClose,
	PopoverContent,
	PopoverDescription,
	PopoverHeader,
	PopoverTitle,
	PopoverTrigger,
} from "#lib/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "#lib/components/ui/tabs";
import { Textarea } from "#lib/components/ui/textarea";
import { SITE } from "#lib/seo";
import { page } from "$app/state";

type FeedbackCategory = "feedback" | "bug" | "question";

const CATEGORIES: readonly { value: FeedbackCategory; label: string }[] = [
	{ value: "feedback", label: "Idea" },
	{ value: "bug", label: "Bug" },
	{ value: "question", label: "Question" },
];

let open = $state(false);
let category = $state<FeedbackCategory>("feedback");
let messageText = $state("");
let isSubmitting = $state(false);
let submitted = $state(false);
let errorText = $state<string | null>(null);

function resetFormState(): void {
	messageText = "";
	errorText = null;
	submitted = false;
}

function handleOpenChange(nextOpen: boolean): void {
	open = nextOpen;
	if (!nextOpen) {
		resetFormState();
	}
}

function handleCategoryChange(value: string): void {
	if (value === "feedback" || value === "bug" || value === "question") {
		category = value;
	}
}

async function handleSubmit(event: SubmitEvent): Promise<void> {
	event.preventDefault();
	if (isSubmitting) {
		return;
	}

	const trimmed = messageText.trim();
	if (trimmed.length === 0) {
		errorText = "Enter a message before sending.";
		return;
	}

	isSubmitting = true;
	errorText = null;

	try {
		const { isPostHogInitialized } = await import("../../../hooks.client");
		if (isPostHogInitialized()) {
			const posthog = (await import("posthog-js")).default;
			posthog.capture("feedback_submitted", {
				category,
				message: trimmed,
				path: page.url.pathname,
			});
			submitted = true;
			messageText = "";
			return;
		}

		const subject = encodeURIComponent(`[LightCMS ${category}] Feedback`);
		const body = encodeURIComponent(`${trimmed}\n\nPage: ${page.url.pathname}`);
		window.location.href = `mailto:${SITE.contactEmail}?subject=${subject}&body=${body}`;
		open = false;
		resetFormState();
	} catch {
		errorText = "Could not send feedback. Please try email instead.";
	} finally {
		isSubmitting = false;
	}
}
</script>

<Popover bind:open onOpenChange={handleOpenChange}>
  <PopoverTrigger
    aria-label="Send feedback"
    class="btn btn-sm min-h-11 min-w-11 gap-1.5 text-xs font-semibold hover:preset-tonal"
  >
    <MessageSquare size={15} aria-hidden="true" />
    <span>Feedback</span>
  </PopoverTrigger>
  <PopoverContent
    align="end"
    class="w-80 space-y-3 border border-border bg-popover p-4 text-popover-foreground shadow-xl"
  >
    <PopoverHeader class="flex flex-row items-start justify-between gap-2">
      <div class="space-y-0.5">
        <PopoverTitle class="text-sm font-semibold">Send feedback</PopoverTitle>
        <PopoverDescription class="text-xs">
          Share an idea, bug report, or question.
        </PopoverDescription>
      </div>
      <PopoverClose
        class="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Close feedback"
      >
        <XIcon class="size-4" />
      </PopoverClose>
    </PopoverHeader>

    {#if submitted}
      <div
        class="flex items-center gap-2 rounded-lg border border-border bg-muted/50 p-3 text-xs font-medium"
        role="status"
      >
        <Check size={15} class="shrink-0 text-primary" aria-hidden="true" />
        <span>Thanks for the feedback.</span>
      </div>
      <div class="flex items-center justify-between gap-2">
        <Button.Root
          href={SITE.contactFormUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-sm min-h-9 text-xs font-medium hover:preset-tonal"
        >
          Contact form
        </Button.Root>
        <Button.Root
          type="button"
          onclick={resetFormState}
          class="btn btn-sm preset-filled min-h-9 text-xs font-semibold"
        >
          Send another
        </Button.Root>
      </div>
    {:else}
      <form class="space-y-3" onsubmit={handleSubmit}>
        <Tabs value={category} onValueChange={handleCategoryChange}>
          <TabsList class="grid w-full grid-cols-3">
            {#each CATEGORIES as item (item.value)}
              <TabsTrigger value={item.value} class="text-xs">
                {item.label}
              </TabsTrigger>
            {/each}
          </TabsList>
        </Tabs>

        <div class="space-y-1.5">
          <Label for="feedback-message" class="text-xs font-medium">Message</Label>
          <Textarea
            id="feedback-message"
            bind:value={messageText}
            placeholder="Tell us what happened or what you'd like to see..."
            rows={3}
            maxlength={2000}
            disabled={isSubmitting}
            aria-invalid={errorText !== null}
            class="min-h-20 resize-none text-xs"
          />
          {#if errorText}
            <p class="text-xs font-medium text-destructive" role="alert">
              {errorText}
            </p>
          {/if}
        </div>

        <div class="flex items-center justify-between gap-2">
          <Button.Root
            href={`mailto:${SITE.contactEmail}`}
            class="btn btn-sm min-h-9 px-2 text-xs font-medium text-muted-foreground hover:preset-tonal hover:text-foreground"
          >
            Email instead
          </Button.Root>
          <Button.Root
            type="submit"
            disabled={isSubmitting}
            class="btn btn-sm preset-filled min-h-9 gap-1.5 text-xs font-semibold"
          >
            <Send size={13} aria-hidden="true" />
            <span>{isSubmitting ? "Sending..." : "Send"}</span>
          </Button.Root>
        </div>
      </form>
    {/if}
  </PopoverContent>
</Popover>