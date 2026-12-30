import { describe, expect, it, vi } from "vite-plus/test";
import {
  ABOUT_TITLE,
  DEMO_TITLE,
  DOCS_TITLE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  PRIVACY_TITLE,
  resolvePageSeo,
} from "#lib/seo";
import type { PageServerLoadEvent as IndexLoadEvent } from "./$types";
import type { PageServerLoadEvent as ShowcaseLoadEvent } from "./[slug]/$types";

const entry = {
  slug: "example",
  title: "Example site",
  description: "A community website built with LightCMS.",
  website: null,
  image: null,
  imageAlt: "Example site preview",
  raw: "Example content",
};

vi.mock("#lib/server/hall-of-fame", () => ({
  loadHallOfFameEntries: async () => [entry],
}));

vi.mock("#lib/server/markdown", () => ({
  renderDocMarkdown: async () => ({ html: "<p>Example content</p>" }),
}));

import { load as loadIndex } from "./+page.server";
import { load as loadShowcase } from "./[slug]/+page.server";

describe("page SEO", () => {
  it("keeps the main public page titles descriptive", () => {
    const titles = [HOME_TITLE, DEMO_TITLE, ABOUT_TITLE, PRIVACY_TITLE, DOCS_TITLE];

    for (const title of titles) {
      expect(title.length).toBeGreaterThanOrEqual(45);
      expect(title.length).toBeLessThanOrEqual(60);
    }
  });
  it("uses the home description for the home page", () => {
    expect(resolvePageSeo("/").description).toBe(HOME_DESCRIPTION);
    expect(HOME_DESCRIPTION).toContain("Markdown");
  });

  it("uses the Hall of Fame description for its index", async () => {
    const data = await loadIndex({} as IndexLoadEvent);
    if (data === undefined) {
      throw new Error("Hall of Fame load returned no data");
    }
    const seo = resolvePageSeo("/hall-of-fame", data.seo);

    expect(seo.title).toBe("LightCMS Hall of Fame | Website and Project Showcase");
    expect(seo.title.length).toBeGreaterThanOrEqual(45);
    expect(seo.title.length).toBeLessThanOrEqual(60);
    expect(seo.description).toContain("websites and projects made with LightCMS");
  });

  it("uses the showcase description for a project page", async () => {
    const data = await loadShowcase({
      params: { slug: entry.slug },
    } as ShowcaseLoadEvent);
    if (data === undefined) {
      throw new Error("Showcase load returned no data");
    }
    const seo = resolvePageSeo(`/hall-of-fame/${entry.slug}`, data.seo);

    expect(seo.title).toBe("Example site | LightCMS Community Website Showcase");
    expect(seo.title.length).toBeGreaterThanOrEqual(45);
    expect(seo.description).toBe(entry.description);
  });
});
