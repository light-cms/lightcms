<script lang="ts">
import { localizeHref, stripLocaleFromPathname } from "#lib/i18n";
import type { DocNavSection } from "#lib/server/docs";
import { cn } from "#lib/utils";
import { page } from "$app/state";

let {
	sections = [],
	onLinkClick,
}: {
	sections: DocNavSection[];
	onLinkClick?: () => void;
} = $props();

function isActive(slug: string): boolean {
	const currentPath = stripLocaleFromPathname(page.url.pathname);
	const targetPath = `/docs/${slug}`;
	if (currentPath === targetPath) {
		return true;
	}

	return false;
}
</script>

<nav class="space-y-6 text-sm" aria-label="Documentation navigation">
  {#each sections as section (section.title)}
    <div class="space-y-1.5">
      <h3
        class="px-3 font-mono text-[11px] font-bold uppercase tracking-wider text-surface-600-400"
      >
        {section.title}
      </h3>
      <ul class="space-y-0.5">
        {#each section.items as item (item.slug)}
          {const active = $derived(isActive(item.slug))}
          <li>
            <a
              href={localizeHref(`/docs/${item.slug}`)}
              onclick={onLinkClick}
              class={cn(
                "group flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm transition-all duration-150",
                active
                  ? "preset-tonal-primary font-semibold shadow-xs"
                  : "text-surface-700-300 hover:preset-tonal hover:text-surface-950-50",
              )}
              aria-current={active ? "page" : undefined}
            >
              <span class="truncate">{item.title}</span>
              {#if item.badge}
                <span
                  class="badge preset-tonal-primary font-mono text-[10px] tracking-wide uppercase"
                >
                  {item.badge}
                </span>
              {/if}
            </a>
          </li>
        {/each}
      </ul>
    </div>
  {/each}
</nav>
