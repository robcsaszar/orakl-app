import adapter from "@sveltejs/adapter-node";
import type { Config } from "@sveltejs/kit";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

const config: Config = {
  preprocess: vitePreprocess(),
  // WHY: docs/adr/0046-build-script-and-tooling-rules.md
  ...(process.env.SVELTE_DEV_META === "1"
    ? {
        vitePlugin: {
          dynamicCompileOptions: ({ compileOptions }) =>
            compileOptions.generate === "client" ? { dev: true } : undefined,
        },
      }
    : {}),
  kit: {
    adapter: adapter(),
    alias: {
      "@": "./src",
      data: "./data",
    },
    csp: {
      mode: "nonce",
      directives: {
        "default-src": ["self"],
        "script-src": ["self", "https://visitors.nhg.app"],
        "style-src": ["self", "unsafe-inline"],
        "img-src": ["self", "data:", "blob:"],
        "connect-src": [
          "self",
          "blob:",
          "https://visitors.nhg.app",
          "https://bugs.nhg.app",
        ],
        "font-src": ["self", "data:"],
        "object-src": ["none"],
        "base-uri": ["self"],
        "form-action": ["self"],
        "frame-ancestors": ["none"],
      },
    },
  },
};

export default config;
