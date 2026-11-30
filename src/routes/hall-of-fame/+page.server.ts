import { loadHallOfFameEntries } from "#lib/server/hall-of-fame";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load: PageServerLoad = async () => ({
  entries: await loadHallOfFameEntries(),
});
