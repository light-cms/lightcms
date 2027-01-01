<script lang="ts">
import ArrowLeft from "@lucide/svelte/icons/arrow-left";
import ArrowRight from "@lucide/svelte/icons/arrow-right";
import { Separator } from "bits-ui";
import { onMount } from "svelte";
import { DocsBlogBanner } from "#lib/components/custom";
import { DocBreadcrumbLlm } from "#lib/components/docs";
import * as m from "#lib/i18n/messages";
import type { PageProps } from "./$types";

let { data }: PageProps = $props();

const COPY_ICON_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
const CHECK_ICON_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

onMount(() => {
	const preBlocks =
		document.querySelectorAll<HTMLPreElement>(".docs-article pre");
	for (const pre of preBlocks) {
		if (pre.querySelector(".copy-code-btn")) {
			continue;
		}
		pre.style.position = "relative";
		const button = document.createElement("button");
		button.type = "button";
		button.className =
			"copy-code-btn focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500";
		button.setAttribute("aria-label", m.docs_copy_code());
		button.innerHTML = COPY_ICON_SVG;
		button.addEventListener("click", async () => {
			const codeEl = pre.querySelector("code");
			const textToCopy = codeEl ? codeEl.textContent : pre.textContent;
			try {
				await navigator.clipboard.writeText(textToCopy ?? "");
				button.innerHTML = CHECK_ICON_SVG;
				button.setAttribute("aria-label", m.docs_copied());
				setTimeout(() => {
					button.innerHTML = COPY_ICON_SVG;
					button.setAttribute("aria-label", m.docs_copy_code());
				}, 2000);
			} catch {
				// Clipboard permission may be denied in restricted contexts.
			}
		});
		pre.appendChild(button);
	}
});
</script>

<article class="space-y-6">
  <!-- Breadcrumb and LLM action button -->
  <header class="space-y-4">
    <DocBreadcrumbLlm section={data.section} title={data.title} rawMarkdown={data.raw} />

    <!-- Document Heading -->
    <div class="space-y-3 pt-2">
      <div class="flex items-center gap-3 flex-wrap">
        <h1 class="text-3xl font-black tracking-tight text-surface-950-50 sm:text-4xl lg:text-5xl">
          {data.title}
        </h1>
        {#if data.badge}
          <span class="badge preset-tonal-primary font-mono text-xs font-bold uppercase">
            {data.badge}
          </span>
        {/if}
      </div>

      {#if data.description}
        <p class="text-base sm:text-lg leading-relaxed text-surface-700-300 font-normal">
          {data.description}
        </p>
      {/if}
    </div>

    <Separator.Root class="hr my-6" decorative />
  </header>
  <!-- Prose Markdown Content -->
  <div class="docs-article">
    {@html data.content}
  </div>

  <Separator.Root class="hr my-10" decorative />

  <!-- Next / Previous Guides Navigation -->
  <nav aria-label="Previous and next guides" class="grid gap-4 sm:grid-cols-2 pt-2">
    {#if data.previous}
      <a
        href={data.previous.slug}
        class="card preset-outlined-surface-200-800 bg-surface-100-900/60 group flex flex-col justify-between p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-500/40 hover:bg-surface-100-900 hover:shadow-xs"
      >
        <span
          class="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-surface-700-300 group-hover:text-primary-600-400"
        >
          <ArrowLeft size={13} class="transition-transform group-hover:-translate-x-1" />
          {m.docs_previous()}
        </span>
        <span
          class="mt-2 text-sm font-bold text-surface-950-50 group-hover:text-primary-600-400 line-clamp-1"
        >
          {data.previous.title}
        </span>
      </a>
    {:else}
      <div class="hidden sm:block"></div>
    {/if}

    {#if data.next}
      <a
        href={data.next.slug}
        class="card preset-outlined-surface-200-800 bg-surface-100-900/60 group flex flex-col justify-between p-4 text-right transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-500/40 hover:bg-surface-100-900 hover:shadow-xs"
      >
        <span
          class="flex items-center justify-end gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-surface-700-300 group-hover:text-primary-600-400"
        >
          {m.docs_next()}
          <ArrowRight size={13} class="transition-transform group-hover:translate-x-1" />
        </span>
        <span
          class="mt-2 text-sm font-bold text-surface-950-50 group-hover:text-primary-600-400 line-clamp-1"
        >
          {data.next.title}
        </span>
      </a>
    {/if}
  </nav>

  <div class="pt-8">
    <DocsBlogBanner />
  </div>
</article>

<style>
  .docs-article {
    color: var(--color-surface-950-50);
    font-size: 1rem;
    line-height: 1.8;
    overflow-wrap: break-word;
  }

  .docs-article > :global(*:first-child) {
    margin-top: 0;
  }

  .docs-article > :global(*:last-child) {
    margin-bottom: 0;
  }

  .docs-article :global(h1),
  .docs-article :global(h2),
  .docs-article :global(h3),
  .docs-article :global(h4) {
    color: var(--color-surface-950-50);
    font-weight: 800;
    letter-spacing: -0.015em;
    line-height: 1.25;
    scroll-margin-top: 6rem;
  }

  .docs-article :global(h1) {
    font-size: 2rem;
    margin: 2.5rem 0 1rem;
  }

  .docs-article :global(h2) {
    font-size: 1.5rem;
    margin: 3rem 0 1rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid var(--color-surface-200-800);
  }

  .docs-article :global(h3) {
    font-size: 1.25rem;
    margin: 2rem 0 0.75rem;
  }

  .docs-article :global(h4) {
    font-size: 1.05rem;
    margin: 1.5rem 0 0.5rem;
  }

  .docs-article :global(p) {
    margin: 1.25rem 0;
  }

  .docs-article :global(a) {
    color: var(--color-primary-600-400);
    text-decoration: underline;
    text-underline-offset: 4px;
    text-decoration-thickness: 1.5px;
    transition: opacity 150ms ease;
  }

  .docs-article :global(a:hover) {
    opacity: 0.8;
    text-decoration-thickness: 2px;
  }

  .docs-article :global(strong) {
    color: var(--color-surface-950-50);
    font-weight: 700;
  }

  .docs-article :global(del) {
    color: var(--color-surface-700-300);
  }

  .docs-article :global(ul),
  .docs-article :global(ol) {
    margin: 1.25rem 0;
    padding-left: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .docs-article :global(ul) {
    list-style-type: disc;
  }

  .docs-article :global(ol) {
    list-style-type: decimal;
  }

  .docs-article :global(li::marker) {
    color: var(--color-primary-600-400);
    font-weight: 600;
  }

  .docs-article :global(li > ul),
  .docs-article :global(li > ol) {
    margin: 0.5rem 0 0;
  }

  .docs-article :global(code) {
    font-family: var(--font-mono, ui-monospace, monospace);
    font-size: 0.875em;
  }

  .docs-article :global(:not(pre) > code) {
    background-color: var(--color-surface-200-800);
    color: var(--color-surface-950-50);
    border: 1px solid var(--color-surface-300-700);
    border-radius: calc(var(--radius-base) * 0.8);
    padding: 0.15rem 0.4rem;
    font-weight: 500;
  }

  .docs-article :global(pre) {
    margin: 1.75rem 0;
    padding: 1.25rem 1.5rem;
    border-radius: var(--radius-container);
    border: 1px solid var(--color-surface-200-800);
    background-color: var(--color-surface-100-900);
    overflow-x: auto;
    font-size: 0.875rem;
    line-height: 1.75;
    position: relative;
  }

  .docs-article :global(pre code) {
    background-color: var(--tw-ring-color);
    border: none;
    padding: 0;
  }

  .docs-article :global(blockquote) {
    margin: 1.75rem 0;
    padding: 0.75rem 1.25rem;
    border-left: 3px solid var(--color-primary-500);
    border-radius: 0 var(--radius-base) var(--radius-base) 0;
    background-color: color-mix(in oklab, var(--color-primary-500) 8%, var(--tw-ring-color));
    color: var(--color-surface-700-300);
    font-style: normal;
  }

  .docs-article :global(table) {
    width: 100%;
    margin: 1.75rem 0;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 0.875rem;
    border: 1px solid var(--color-surface-200-800);
    border-radius: var(--radius-base);
    overflow: hidden;
  }

  .docs-article :global(th),
  .docs-article :global(td) {
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--color-surface-200-800);
    border-right: 1px solid var(--color-surface-200-800);
    text-align: left;
  }

  .docs-article :global(th:last-child),
  .docs-article :global(td:last-child) {
    border-right: none;
  }

  .docs-article :global(tr:last-child td) {
    border-bottom: none;
  }

  .docs-article :global(th) {
    background-color: var(--color-surface-200-800);
    font-weight: 700;
    color: var(--color-surface-950-50);
  }

  .docs-article :global(tr:nth-child(even) td) {
    background-color: color-mix(in oklab, var(--color-surface-200-800) 30%, var(--tw-ring-color));
  }

  .docs-article :global(img) {
    max-width: 100%;
    height: auto;
    border-radius: var(--radius-container);
    border: 1px solid var(--color-surface-200-800);
    margin: 1.75rem 0;
  }

  .docs-article :global(a:has(> img[src*="youtube.com"])),
  .docs-article :global(a:has(> img[src*="ytimg.com"])) {
    display: block;
    position: relative;
    margin: 1.75rem 0;
    border-radius: var(--radius-container);
    overflow: hidden;
    text-decoration: none;
  }

  .docs-article :global(a:has(> img[src*="youtube.com"]) img),
  .docs-article :global(a:has(> img[src*="ytimg.com"]) img) {
    margin: 0;
    width: 100%;
    display: block;
    transition: transform 200ms ease;
  }

  .docs-article :global(a:has(> img[src*="youtube.com"]):hover img),
  .docs-article :global(a:has(> img[src*="ytimg.com"]):hover img) {
    transform: scale(1.02);
  }

  .docs-article :global(a:has(> img[src*="youtube.com"])::after),
  .docs-article :global(a:has(> img[src*="ytimg.com"])::after) {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 4rem;
    height: 2.75rem;
    background-color: rgba(220, 38, 38, 0.9);
    border-radius: 0.85rem;
    background-image: url("https://cdn.jsdelivr.net/npm/simple-icons@16.38.1/icons/viaplay.svg");
    background-position: center;
    background-repeat: no-repeat;
    background-size: 1.5rem 1.5rem;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    transition:
      transform 200ms ease,
      background-color 200ms ease;
    pointer-events: none;
  }

  .docs-article :global(a:has(> img[src*="youtube.com"]):hover::after),
  .docs-article :global(a:has(> img[src*="ytimg.com"]):hover::after) {
    background-color: rgb(220, 38, 38);
    transform: translate(-50%, -50%) scale(1.1);
  }

  :global(.copy-code-btn) {
    position: absolute;
    top: 0.75rem;
    right: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
    border: 1px solid var(--color-surface-200-800);
    background-color: var(--color-surface-50-950);
    color: var(--color-surface-700-300);
    opacity: 0;
    transition:
      opacity 150ms ease,
      color 150ms ease;
    cursor: pointer;
  }

  .docs-article :global(pre:hover .copy-code-btn) {
    opacity: 1;
  }

  :global(.copy-code-btn:hover) {
    color: var(--color-surface-950-50);
    border-color: var(--color-primary-500);
  }
</style>
