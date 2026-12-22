<script lang="ts">
import Minus from "@lucide/svelte/icons/minus";
import Plus from "@lucide/svelte/icons/plus";
import { Accordion } from "@skeletonlabs/skeleton-svelte";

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
</script>

<section class="mx-auto max-w-3xl space-y-8" aria-labelledby="faq-section-title">
  <div class="space-y-2 text-center">
    <h2
      id="faq-section-title"
      class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl lg:text-4xl"
    >
      Questions people ask.
    </h2>
  </div>

  <Accordion
    collapsible
    defaultValue={["what-is-lightcms"]}
    class="gap-0 divide-y divide-surface-200-800 border-y border-surface-200-800"
  >
    {#each FAQ_ITEMS as item (item.id)}
      <Accordion.Item value={item.id} class="gap-0">
        <h3>
          <Accordion.ItemTrigger
            class="flex min-h-14 w-full items-center justify-between gap-4 rounded-none px-2 py-4 text-left text-sm font-medium text-surface-950-50 transition-colors hover:preset-tonal sm:text-base"
          >
            <span>{item.question}</span>
            <Accordion.ItemIndicator class="group shrink-0 text-surface-700-300">
              <Minus size={16} class="hidden group-data-[state=open]:block" aria-hidden="true" />
              <Plus size={16} class="block group-data-[state=open]:hidden" aria-hidden="true" />
            </Accordion.ItemIndicator>
          </Accordion.ItemTrigger>
        </h3>
        <Accordion.ItemContent class="px-2 pb-5 pt-0 text-sm leading-relaxed text-surface-700-300">
          {item.answer}
        </Accordion.ItemContent>
      </Accordion.Item>
    {/each}
  </Accordion>
</section>
