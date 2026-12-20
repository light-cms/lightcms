import adapter from "@sveltejs/adapter-auto";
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
    allowedHosts: true,
  },
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      csrf: {
        // SvelteKit's pre-handle CSRF check rejects non-browser OAuth2/MCP POSTs
        // without a matching Origin header; hooks.server.ts enforces CSRF per route.
        trustedOrigins: ["*"],
      },
      paths: {
        relative: false,
      },
      prerender: {
        handleMissingId: "warn",
        handleHttpError: ({ path, referrer, message }) => {
          console.warn(`[prerender] ${message} at ${path} (linked from ${referrer})`);
        },
      },
      experimental: { remoteFunctions: true, forkPreloads: true },
      tracing: { server: true },
      compilerOptions: { experimental: { async: true } },
    }),
  ],
  devtools: { apply: "serve", clientAuth: true },
});
