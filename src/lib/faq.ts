export interface LandingFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const LANDING_FAQ_ITEMS: readonly LandingFaqItem[] = [
  {
    id: "what-is-lightcms",
    question: "What is a Git based CMS like LightCMS?",
    answer:
      "LightCMS is an open source, git based headless CMS for teams using static site generators. You write inside the editor with structured frontmatter fields, and LightCMS commits plain Markdown with frontmatter straight to your GitHub repository without maintaining a separate content database.",
  },
  {
    id: "is-lightcms-free",
    question: "Is LightCMS free and open source?",
    answer:
      "Yes. LightCMS is open source software built with SvelteKit and TypeScript. You can test plain Markdown and frontmatter editing in the live browser demo without an account, use the hosted workspace with your GitHub repository, or follow the self hosting guide to run your own server. It is free to use and supported by donations.",
  },
  {
    id: "supported-ssgs",
    question: "Which static site generators does LightCMS support?",
    answer:
      "LightCMS works with Hugo, Astro, Zola, Jekyll, Eleventy, SvelteKit, mdBook, Zine, and other static site generators that read plain Markdown with YAML or TOML frontmatter from a repository. Because nothing is stored in a proprietary format, your existing build scripts and templates work without lock in.",
  },
  {
    id: "database-requirement",
    question: "Does LightCMS store my repository content in a database?",
    answer:
      "No. LightCMS commits plain Markdown files, frontmatter, and images directly to your git repository. The PostgreSQL database only tracks user authentication sessions, passkeys, and GitHub App installation metadata.",
  },
  {
    id: "image-handling",
    question: "How does image optimization work inside the editor?",
    answer:
      "When you upload JPG or PNG images inside the editor, LightCMS converts them to WebP and commits them to your repository under /static/images. Smaller image payloads keep static site generator builds fast and pages lightweight.",
  },
  {
    id: "voice-harper-ai",
    question: "Can I connect an OpenAI compatible model, dictation, or Harper?",
    answer:
      "Yes. Inside the editor, you can connect an OpenAI compatible endpoint as a writing copilot to draft sections or adapt frontmatter templates, dictate posts through Wit.ai, Deepgram, AssemblyAI, or an OpenAI Whisper compatible endpoint, and proofread locally in your browser with Harper.",
  },
  {
    id: "newsy-newsletters",
    question: "Can I send newsletters from Markdown posts in my repository?",
    answer:
      "Yes. LightCMS pairs with Newsy, an open source git based newsletter tool that watches new Markdown commits in your repository and sends subscriber updates through GitHub issues.",
  },
] as const;
