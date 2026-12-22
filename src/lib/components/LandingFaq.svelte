<script lang="ts">
import Minus from "@lucide/svelte/icons/minus";
import Plus from "@lucide/svelte/icons/plus";

interface FaqItem {
	id: string;
	question: string;
	answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
	{
		id: "what-is-lightcms",
		question: "What is LightCMS?",
		answer:
			"LightCMS is an open source, Git based headless CMS and content management system. Where you write in a gorgeous editor, and LightCMS commits plain Markdown with frontmatter schema directly into your git repository.",
	},
	{
		id: "is-lightcms-free",
		question: "Is LightCMS free and open source?",
		answer:
			"Yes. LightCMS is open source software built with SvelteKit and TypeScript. You can try the live browser demo with no account, use the hosted workspace, or self host your own instance. And it's all free we are sustained via donations",
	},
	{
		id: "supported-ssgs",
		question: "Which static site generators does it work with?",
		answer:
			"LightCMS is designed to be ssg neutral so it works with Hugo, Astro, Zola, Jekyll, Eleventy, SvelteKit, mdBook, Zine, and any generator that reads Markdown files with frontmatter schema.",
	},
	{
		id: "database-requirement",
		question: "Does LightCMS store my content in a database?",
		answer:
			"No. All posts, pages, and images live directly inside your own git repository as plain files. Db is used only for user sessions, passkeys, and GitHub App installations.",
	},
	{
		id: "image-handling",
		question: "How does image handling work?",
		answer:
			"When you upload JPG or PNG images in the editor, LightCMS converts them to WebP and commits them to your repository under /static/images so your static site serves optimized media. And webp gets better serp scores compared to jpg or png.",
	},
	{
		id: "voice-harper-ai",
		question: "Can I use dictation, Harper, or AI tools?",
		answer:
			"Yes. The editor supports dictation via Wit.ai, Deepgram, AssemblyAI, or any OpenAI compatible transcription, in browser grammar checking with Harper, an optional OpenAI compatible llm as copilot.",
	},
	{
		id: "newsy-newsletters",
		question: "Can I send newsletters from my posts?",
		answer:
			"Yes. LightCMS recommends Newsy, an open source git based newsletter platform that monitors repository posts and notifies the subscriber via GitHub issues.",
	},
	{
		id: "self-hosting",
		question: "Can I self host LightCMS?",
		answer:
			"Yes. You can deploy your own LightCMS instance using any serverless platform, a GitHub App, and optional SMTP, speech to text, and OpenAI compatible endpoints by following the self hosting guide.",
	},
] as const;

let openId = $state<string | null>("what-is-lightcms");

function toggleItem(id: string): void {
	if (openId === id) {
		openId = null;
		return;
	}
	openId = id;
}
</script>

<section class="mx-auto max-w-3xl space-y-8" aria-labelledby="faq-section-title">
  <div class="space-y-2 text-center">
    <h2
      id="faq-section-title"
      class="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl"
    >
      Questions people ask.
    </h2>
  </div>

  <div class="divide-y divide-border border-y border-border">
    {#each FAQ_ITEMS as item (item.id)}
      {const isOpen = $derived(openId === item.id)}
      <div>
        <button
          type="button"
          id={`faq-trigger-${item.id}`}
          aria-expanded={isOpen}
          aria-controls={`faq-panel-${item.id}`}
          onclick={() => toggleItem(item.id)}
          class="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium text-foreground transition-colors hover:text-primary sm:text-base"
        >
          <span>{item.question}</span>
          <span class="shrink-0 text-muted-foreground" aria-hidden="true">
            {#if isOpen}
              <Minus size={16} />
            {:else}
              <Plus size={16} />
            {/if}
          </span>
        </button>

        {#if isOpen}
          <div
            id={`faq-panel-${item.id}`}
            role="region"
            aria-labelledby={`faq-trigger-${item.id}`}
            class="pb-5 text-sm leading-relaxed text-muted-foreground"
          >
            {item.answer}
          </div>
        {/if}
      </div>
    {/each}
  </div>
</section>
