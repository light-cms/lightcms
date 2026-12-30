<script lang="ts">
interface DocCardItem {
	title: string;
	description: string;
	icon?: any;
	badge?: string;
	href?: string;
}

let {
	cards = [],
}: {
	cards: DocCardItem[];
} = $props();
</script>

<div class="my-8 grid gap-5 sm:grid-cols-2">
  {#each cards as card (card.title)}
    <div
      class="card preset-outlined-surface-200-800 bg-surface-100-900 group relative flex flex-col justify-between rounded-2xl p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-500/40 hover:shadow-md"
    >
      <div class="space-y-3">
        <div class="flex items-center justify-between gap-3">
          <h3
            class="text-xl font-bold tracking-tight text-surface-950-50 group-hover:text-primary-600-400 transition-colors"
          >
            {card.title}
          </h3>
          {#if card.badge}
            <span class="badge preset-tonal-primary font-mono text-[10px] uppercase">
              {card.badge}
            </span>
          {/if}
        </div>
        <p class="text-sm leading-relaxed text-surface-700-300">
          {card.description}
        </p>
      </div>

      {#if card.href}
        <div class="mt-4 pt-2">
          <a
            href={card.href}
            class="anchor inline-flex items-center gap-1.5 font-mono text-xs font-semibold"
          >
            Explore {card.title} &rarr;
          </a>
        </div>
      {/if}
    </div>
  {/each}
</div>
