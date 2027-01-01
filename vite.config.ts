import { svelteDevtools } from "@sveltejs/vite-devtools-svelte";
import adapter from "@sveltejs/adapter-auto";
import { enhancedImages } from "@sveltejs/enhanced-img";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  fmt: {
    ignorePatterns: [],
  },
  server: {
    cors: { origin: "*" },
  },
  plugins: [
    svelteDevtools(),
    enhancedImages(),
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      tracing: { server: true },
      csrf: {
        trustedOrigins: ["*"],
      },
      paths: {
        relative: true,
      },
      prerender: {
        handleMissingId: "warn",
      },
      experimental: { remoteFunctions: true },
      compilerOptions: {
        experimental: { async: true },
      },
    }),
  ],
  devtools: { apply: "serve", clientAuth: true },
});
