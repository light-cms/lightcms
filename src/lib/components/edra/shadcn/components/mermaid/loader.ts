import type { Mermaid } from "mermaid";
import { browser } from "$app/env";

export const MERMAID_CDN_URL =
  "https://cdn.jsdelivr.net/npm/mermaid@12.4.1/dist/mermaid.esm.min.mjs";

export type MermaidTheme = "dark" | "default";

let currentTheme: MermaidTheme = "default";
let initializedTheme: MermaidTheme | null = null;
let mermaidPromise: Promise<Mermaid> | null = null;

export function setMermaidTheme(theme: MermaidTheme): void {
  currentTheme = theme;
}

async function importMermaidFromCdn(): Promise<Mermaid> {
  if (!browser) {
    throw new Error("Mermaid can only be loaded in the browser.");
  }

  const module = (await import(/* @vite-ignore */ MERMAID_CDN_URL)) as {
    default: Mermaid;
  };
  return module.default;
}

export async function getMermaid(): Promise<Mermaid> {
  if (mermaidPromise === null) {
    mermaidPromise = importMermaidFromCdn().catch((error: unknown) => {
      mermaidPromise = null;
      throw error;
    });
  }

  const mermaid = await mermaidPromise;
  if (initializedTheme !== currentTheme) {
    mermaid.initialize({
      startOnLoad: false,
      theme: currentTheme,
      securityLevel: "loose",
      fontFamily: "inherit",
    });
    initializedTheme = currentTheme;
  }

  return mermaid;
}
