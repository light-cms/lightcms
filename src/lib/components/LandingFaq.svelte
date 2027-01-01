<script lang="ts">
import * as Accordion from "#lib/components/ui/accordion";
import { LANDING_FAQ_ITEMS } from "#lib/faq";

let openItem = $state<string>("what-is-lightcms");
</script>

<section class="mx-auto max-w-3xl space-y-8" aria-labelledby="faq-section-title">
  <div class="space-y-2 text-center">
    <h2
      id="faq-section-title"
      class="text-2xl font-bold tracking-tight text-surface-950-50 sm:text-3xl lg:text-4xl"
    >
      Frequently asked questions
    </h2>
    <p class="text-sm leading-relaxed text-surface-700-300 sm:text-base">
      Answers about LightCMS, The git based content management system with an editor so gorgeous that will definitely make
      you feel an writter again.
    </p>
  </div>

  <Accordion.Root
    type="single"
    bind:value={openItem}
    class="divide-y divide-surface-200-800 border-y border-surface-200-800"
  >
    {#each LANDING_FAQ_ITEMS as item (item.id)}
      <Accordion.Item value={item.id} class="border-b-0">
        <Accordion.Trigger
          level={3}
          class="min-h-14 cursor-pointer rounded-none px-2 py-4 text-left text-sm font-medium text-surface-950-50 hover:text-surface-950-50 hover:preset-tonal sm:text-base"
        >
          {item.question}
        </Accordion.Trigger>
        <Accordion.Content class="px-2 text-sm text-surface-700-300">
          {item.answer}
        </Accordion.Content>
      </Accordion.Item>
    {/each}
  </Accordion.Root>
</section>
