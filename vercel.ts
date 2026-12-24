import type { VercelConfig } from "@vercel/config/v1";

export const config: VercelConfig = {
  framework: "sveltekit",
  installCommand: "bun install --frozen-lockfile",
  buildCommand: "bun run build",
  devCommand: "bun run dev",
  fluid: true,
  bunVersion: "1.4.x",
};
