import { json } from "@sveltejs/kit";
import { baseLocale, locales } from "#lib/i18n";
import { groupDocsBySection, loadDocEntries } from "#lib/server/docs";
import type { RequestHandler } from "./$types";

function resolveSupportedLocale(rawLocale: string | null): string {
  if (!rawLocale) {
    return baseLocale;
  }
  const normalized = rawLocale.trim().toLowerCase();
  for (const locale of locales) {
    if (locale.toLowerCase() === normalized) {
      return locale;
    }
  }
  return baseLocale;
}

export const GET: RequestHandler = async ({ url }) => {
  const locale = resolveSupportedLocale(url.searchParams.get("locale"));
  const entries = await loadDocEntries(locale);
  const sections = groupDocsBySection(entries);

  return json({ locale, sections });
};
