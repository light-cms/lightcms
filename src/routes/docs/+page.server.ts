import { redirect } from "@sveltejs/kit";
import { localizeHref, resolveLocaleFromPathname } from "#lib/i18n";
import { groupDocsBySection, loadDocEntries } from "#lib/server/docs";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export const load: PageServerLoad = async ({ url }) => {
  const locale = resolveLocaleFromPathname(url.pathname);
  const entries = await loadDocEntries(locale);
  const sections = groupDocsBySection(entries);
  const firstDoc = sections[0]?.items[0];

  if (!firstDoc) {
    redirect(307, localizeHref("/", { locale }));
  }

  redirect(307, localizeHref(`/docs/${firstDoc.slug}`, { locale }));
};
