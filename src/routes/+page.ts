import { LANDING_FAQ_ITEMS } from "#lib/faq";
import type { PageSeoOverride } from "#lib/seo";
import { HOME_DESCRIPTION, SITE } from "#lib/seo";

export const prerender = true;
export const load = (): { seo: PageSeoOverride } => ({
  seo: {
    jsonLd: [
      {
        "@type": "SoftwareApplication",
        name: SITE.name,
        url: SITE.origin,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description: HOME_DESCRIPTION,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
      {
        "@type": "FAQPage",
        mainEntity: LANDING_FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  },
});
