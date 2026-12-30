<script lang="ts">
import ArrowRight from "@lucide/svelte/icons/arrow-right";
import BookOpen from "@lucide/svelte/icons/book-open";
import FileText from "@lucide/svelte/icons/file-text";
import { Button } from "bits-ui";
import { DocsBlogBanner } from "#lib/components/custom";
import { localizeHref } from "#lib/i18n";
import * as m from "#lib/i18n/messages";

interface DocPost {
	slug: string;
	title: string;
	description?: string;
}

let {
	data,
}: {
	data: { title?: string; posts?: DocPost[] };
} = $props();

const title = $derived(data.title ?? m.docs_title());
const posts = $derived(data.posts ?? []);
const guideLabel = $derived(
	posts.length === 1 ? m.docs_guide_singular() : m.docs_guide_plural(),
);
</script>

<section class="space-y-10 py-6 sm:py-10">
  <header class="max-w-2xl space-y-4">
    <span class="badge preset-outlined-surface-200-800 gap-2 px-3 py-1 text-xs font-semibold">
      <BookOpen size={13} class="text-primary-600-400" />
      {title}
    </span>
    <span class="badge preset-tonal">{posts.length} {guideLabel}</span>
  </header>

  {#if posts.length > 0}
    <div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {#each posts as post, i}
        <Button.Root
          href={localizeHref(post.slug)}
          class="card preset-outlined-surface-200-800 bg-surface-100-900 group flex h-full flex-col justify-between gap-4 p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
        >
          <div class="space-y-3">
            <div class="flex items-start justify-between gap-3">
              <span
                class="flex size-10 items-center justify-center rounded-xl preset-tonal-primary transition-colors duration-200 group-hover:preset-filled-primary-500"
              >
                <FileText size={20} />
              </span>
              <span class="badge preset-outlined-surface-200-800 font-mono">
                {String(i + 1).padStart(2, "0")}
              </span>
            </div>
            <h2 class="text-lg font-bold group-hover:text-primary-600-400">
              {post.title}
            </h2>
            {#if post.description}
              <p class="text-xs leading-5 opacity-75">
                {post.description}
              </p>
            {/if}
          </div>
          <footer class="mt-auto">
            <span class="inline-flex items-center gap-1.5 text-xs font-bold text-primary-600-400">
              {m.docs_read_guide()}
              <ArrowRight
                size={14}
                class="transition-transform duration-200 group-hover:translate-x-1"
              />
            </span>
          </footer>
        </Button.Root>
      {/each}
    </div>
  {:else}
    <div
      class="card border border-dashed border-surface-300-700 flex flex-col items-center gap-3 px-6 py-16 text-center"
    >
      <span class="flex size-12 items-center justify-center rounded-xl preset-tonal">
        <BookOpen size={22} />
      </span>
    </div>
  {/if}

  <DocsBlogBanner />
</section>
