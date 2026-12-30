import { loadHallOfFameEntries } from "#lib/server/hall-of-fame";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load: PageServerLoad = async () => ({
  entries: await loadHallOfFameEntries(),
  seo: {
    title: "LightCMS Hall of Fame | Website and Project Showcase",
    description:
      "A collection of websites and projects made with LightCMS. Get inspired by what the community is building.",
  },
});
