import { baseLocale, locales, localizeHref, stripLocaleFromPathname } from "#lib/i18n";

export const SITE = {
  name: "LightCMS",
  origin: "https://www.lightcms.me",
  locale: "en_US",
  repository: "https://github.com/light-cms/lightcms",
  contactEmail: "hello@lightcms.me",
  contactFormUrl: "https://app.youform.com/forms/smwrhikc",
  sponsorUrl: "https://buymeacoffee.com/pratyay360",
  blogUrl: "https://blogs.lightcms.me",
  twitterUrl: "https://x.com/lightcms5",
  blueskyUrl: "https://bsky.app/@lightcms.bsky.app",
} as const;

export const HOME_TITLE = `${SITE.name} | Git based CMS for static site generators`;

export const ABOUT_TITLE = `About ${SITE.name} | A simple, Git based headless CMS`;

export const PRIVACY_TITLE = `${SITE.name} Privacy Policy | Data Use and Account Protection`;

export const DOCS_TITLE = `${SITE.name} Documentation | Setup, Editing and Publishing`;

export const HOME_DESCRIPTION =
  "LightCMS is an open source git based CMS for static site generators. Commit plain Markdown with frontmatter to your git repository, or self host.";

export const DEMO_TITLE = `Try the LightCMS Editor | Live Markdown CMS Demo`;

export const DEMO_DESCRIPTION =
  "Try the LightCMS editor in your browser: edit frontmatter, write Markdown and save a sample post. No account needed, nothing is committed to a repository.";

export const ABOUT_DESCRIPTION =
  "Learn how LightCMS works: a focused, fast CMS that stores every post as markdown in your own GitHub repository, with an access model Git already provides.";

export const PRIVACY_DESCRIPTION =
  "How LightCMS collects, uses, and protects your account, authentication, and GitHub repository access data.";

export const DOCS_DESCRIPTION =
  "Local LightCMS documentation: connect a repository, organize collections, edit markdown, and publish without leaving the app.";

export const DEFAULT_OG_IMAGE = "/og-image.png";

/** Structured data a page contributes on top of the site-wide defaults. */
export type PageSeoOverride = {
  title?: string;
  description?: string;
  type?: "website" | "article";
  image?: string;
  imageAlt?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
};

export type PageSeo = Omit<PageSeoOverride, "jsonLd"> & {
  title: string;
  description: string;
  type: "website" | "article";
  image: string;
  imageAlt: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
};

type RouteDefaults = { title: string; description: string };

const ROUTE_DEFAULTS: Record<string, RouteDefaults> = {
  "/": { title: HOME_TITLE, description: HOME_DESCRIPTION },
  "/demo": { title: DEMO_TITLE, description: DEMO_DESCRIPTION },
  "/about": { title: ABOUT_TITLE, description: ABOUT_DESCRIPTION },
  "/privacy": { title: PRIVACY_TITLE, description: PRIVACY_DESCRIPTION },
  "/docs": { title: DOCS_TITLE, description: DOCS_DESCRIPTION },
};

const FALLBACK: RouteDefaults = {
  title: SITE.name,
  description: HOME_DESCRIPTION,
};

export const NOINDEX_PREFIXES: readonly string[] = ["/auth", "/signout", "/cms"];

const OG_LOCALE_BY_LOCALE: Record<string, string> = {
  en: "en_US",
  af: "af_ZA",
  ar: "ar_AR",
  ca: "ca_ES",
  cs: "cs_CZ",
  da: "da_DK",
  de: "de_DE",
  el: "el_GR",
  es: "es_ES",
  fi: "fi_FI",
  fr: "fr_FR",
  he: "he_IL",
  hu: "hu_HU",
  it: "it_IT",
  ja: "ja_JP",
  ko: "ko_KR",
  nl: "nl_NL",
  no: "no_NO",
  pl: "pl_PL",
  pt: "pt_PT",
  "pt-BR": "pt_BR",
  ro: "ro_RO",
  ru: "ru_RU",
  sr: "sr_RS",
  sv: "sv_SE",
  tr: "tr_TR",
  uk: "uk_UA",
  vi: "vi_VN",
  "zh-CN": "zh_CN",
  "zh-TW": "zh_TW",
};

/** Open Graph locale (e.g. `es_ES`) for an i18n locale code, defaulting to the site locale. */
export function ogLocaleFor(locale: string): string {
  return OG_LOCALE_BY_LOCALE[locale] ?? SITE.locale;
}

export type HreflangAlternate = { hreflang: string; href: string };

/** Every locale variant of a path plus an `x-default` pointing at the base locale. */
export function buildHreflangAlternates(pathname: string): HreflangAlternate[] {
  const alternates: HreflangAlternate[] = locales.map((locale) => ({
    hreflang: locale,
    href: absoluteUrl(localizeHref(pathname, { locale })),
  }));
  alternates.push({
    hreflang: "x-default",
    href: absoluteUrl(localizeHref(pathname, { locale: baseLocale })),
  });

  return alternates;
}

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "");
  }

  return pathname;
}

export function isNoindexPath(pathname: string): boolean {
  const path = normalizePathname(stripLocaleFromPathname(pathname));

  return NOINDEX_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function resolvePageSeo(pathname: string, override: PageSeoOverride = {}): PageSeo {
  const base = ROUTE_DEFAULTS[normalizePathname(pathname)] ?? FALLBACK;
  const title = override.title ?? base.title;

  return {
    title,
    description: override.description ?? base.description,
    type: override.type ?? "website",
    image: override.image ?? DEFAULT_OG_IMAGE,
    imageAlt: override.imageAlt ?? `${SITE.name}: ${title}`,
    ...(override.jsonLd === undefined ? {} : { jsonLd: override.jsonLd }),
  };
}

export function absoluteUrl(pathname: string): string {
  return new URL(pathname, SITE.origin).href;
}

export function canonicalPathname(url: URL | { pathname: string }): string {
  return normalizePathname(url.pathname);
}

export const ORGANIZATION_SCHEMA = {
  "@type": "Organization",
  name: SITE.name,
  url: SITE.origin,
  logo: `${SITE.origin}/apple-touch-icon.png`,
  sameAs: [SITE.repository, SITE.twitterUrl, SITE.blueskyUrl, SITE.blogUrl],
  contactPoint: {
    "@type": "ContactPoint",
    email: SITE.contactEmail,
    contactType: "customer support",
    url: SITE.contactFormUrl,
  },
} as const;

export function buildBreadcrumbsSchema(
  pathname: string,
  pageTitle: string,
): Record<string, unknown> {
  const normalized = normalizePathname(pathname);
  const items: Array<Record<string, unknown>> = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: SITE.origin,
    },
  ];

  if (normalized === "/" || normalized === "") {
    return {
      "@type": "BreadcrumbList",
      itemListElement: items,
    };
  }

  const segments = normalized.split("/").filter((segment) => segment.length > 0);
  let currentPath = "";

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    currentPath += `/${segment}`;
    const isLast = index === segments.length - 1;

    let name = segment.charAt(0).toUpperCase() + segment.slice(1);
    if (isLast) {
      name = pageTitle.split("|")[0].trim();
    } else if (segment === "docs") {
      name = "Docs";
    }

    items.push({
      "@type": "ListItem",
      position: items.length + 1,
      name,
      item: absoluteUrl(currentPath),
    });
  }

  return {
    "@type": "BreadcrumbList",
    itemListElement: items,
  };
}
