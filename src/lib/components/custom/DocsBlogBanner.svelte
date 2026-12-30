<script lang="ts">
import ExternalLink from "@lucide/svelte/icons/external-link";
import Newspaper from "@lucide/svelte/icons/newspaper";
import * as m from "#lib/i18n/messages";
import { SITE } from "#lib/seo";
import { cn } from "#lib/utils";

let { class: className = "" }: { class?: string } = $props();
</script>

<aside
  aria-label="LightCMS Blog"
  class={cn(
    "card preset-outlined-surface-200-800 bg-surface-100-900 flex flex-col items-start justify-between gap-4 p-6 shadow-xs sm:flex-row sm:items-center sm:p-7",
    className,
  )}
>
  <div class="flex items-start gap-4">
    <span class="flex size-11 shrink-0 items-center justify-center rounded-xl preset-tonal-primary">
      <Newspaper size={22} />
    </span>
    <div class="space-y-1">
      <h2 class="text-base font-bold text-surface-950-50">
        {m.blog_banner_title()}
      </h2>
      <p class="text-xs leading-relaxed text-surface-700-300 sm:text-sm">
        {m.blog_banner_desc()}
      </p>
    </div>
  </div>

  <a
    href={SITE.blogUrl}
    target="_blank"
    rel="noreferrer"
    class="btn preset-filled shrink-0 gap-2 font-semibold shadow-xs"
  >
    <span>{m.blog_banner_cta()}</span>
    <ExternalLink size={15} />
  </a>
</aside>
