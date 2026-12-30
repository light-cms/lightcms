import { error } from "@sveltejs/kit";
import { loadHallOfFameEntries } from "#lib/server/hall-of-fame";
import { renderDocMarkdown } from "#lib/server/markdown";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const submissions = await loadHallOfFameEntries();
  const entry = submissions.find(({ slug }) => slug === params.slug);
  if (entry === undefined) {
    throw error(404, "Showcase not found");
  }

  const rendered = await renderDocMarkdown(entry.raw);

  return {
    entry: {
      ...entry,
      content: rendered.html,
    },
    seo: {
      title: `${entry.title} | LightCMS Community Website Showcase`,
      description: entry.description,
    },
  };
};
