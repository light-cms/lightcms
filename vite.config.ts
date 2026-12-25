import { enhancedImages } from "@sveltejs/enhanced-img";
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
    allowedHosts: ["*.lightcms.me"],
  },
  plugins: [
    enhancedImages(),
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      csrf: {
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
