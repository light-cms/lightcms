export interface LandingFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const LANDING_FAQ_ITEMS: readonly LandingFaqItem[] = [
  {
    id: "what-is-lightcms",
    question: "What is LightCMS ?",
    answer:
      "LightCMS is an open source, git based headless cms for static site generators. You write in your browser with structured frontmatter fields, and LightCMS and manages your content versioned in your git repository.",
  },
  {
    id: "is-lightcms-free",
    question: "Is LightCMS free and open source ?",
    answer:
      "Yes ofcourse, LightCMS is as free as possible running even on freetier of every service being used. And it's recommended to host your own instance. BTW, you can contribute to LightCMS in any way possible like patches, issues, or feature requests and even donate money to support the project.",
  },
  {
    id: "supported-ssgs",
    question: "Which static site generators does LightCMS support?",
    answer:
      "LightCMS is built to be zero config by default so any ssg which supports markdown with frontmatter schema, should work out of the box.",
  },
  {
    id: "database-requirement",
    question: "Does LightCMS store my repository content in any database?",
    answer:
      "No. LightCMS don't owns or stores a word from your content . It's transparent by design so anything you write gets to your repository.",
  },
  {
    id: "image-handling",
    question: "How does image optimization work inside the editor?",
    answer:
      "When you upload JPG or PNG images inside the editor, LightCMS converts them to WebP and commits them to your repository.",
  },
  {
    id: "voice-harper-ai",
    question: "Can I connect an OpenAI compatible model, dictation, or Harper for spellchecking?",
    answer:
      "Yes. Inside the editor, you can connect an OpenAI compatible endpoint to draft sections or adapt frontmatter templates, dictate posts through Wit.ai, Deepgram, AssemblyAI, or an OpenAI Whisper compatible endpoint, and check grammar locally on the client side with Harper.",
  },
] as const;
