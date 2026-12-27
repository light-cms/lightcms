import { baseLocale, locales } from "#lib/i18n";
import { groupDocsBySection, loadDocEntries } from "#lib/server/docs";
import type { RequestHandler } from "./$types";

const DOCS_CACHE_CONTROL = "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800";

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

  return Response.json(
    { locale, sections },
    {
      headers: {
        "Cache-Control": DOCS_CACHE_CONTROL,
      },
    },
  );
};
