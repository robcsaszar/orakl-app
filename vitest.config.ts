import { fileURLToPath } from "node:url";
import { getHeapStatistics } from "node:v8";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";
import { BUILD_FLAGS } from "./build-flags.mjs";

export default defineConfig({
  plugins: [svelte()],
  // WHY: docs/adr/0046-build-script-and-tooling-rules.md
  define: {
    __APP_VERSION__: JSON.stringify("test"),
    __BUILD_DATE__: JSON.stringify("test"),
    // WHY: docs/adr/0046-build-script-and-tooling-rules.md
    ...Object.fromEntries(
      BUILD_FLAGS.map((name) => [`__FEATURE_${name}__`, "true"]),
    ),
  },
  test: {
    globals: true,
    // WHY: docs/adr/0046-build-script-and-tooling-rules.md
    exclude: [
      "**/node_modules/**",
      ".claude/**",
      ".stryker-tmp/**",
      "e2e/**",
      "tests/polar-sandbox/**",
      "packages/**",
      "apps/**",
    ],
    testTimeout: 15000,
    environment: "jsdom",
    // WHY: docs/adr/0046-build-script-and-tooling-rules.md
    pool: "vmThreads",
    // WHY: docs/adr/0046-build-script-and-tooling-rules.md
    vmMemoryLimit: Math.floor(getHeapStatistics().heap_size_limit * 0.6),
    setupFiles: ["./tests/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.d.ts"],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 70,
        statements: 80,
        "src/lib/rate-limit.ts": { lines: 100 },
        "src/lib/csrf.ts": { lines: 100 },
        "src/lib/auth.ts": { lines: 90 },
      },
    },
  },
  resolve: {
    conditions: ["browser"],
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      $lib: fileURLToPath(new URL("./src/lib", import.meta.url)),
      data: fileURLToPath(new URL("./data", import.meta.url)),
      "$app/state": fileURLToPath(
        new URL("./tests/stubs/app-state.ts", import.meta.url),
      ),
      "$env/dynamic/private": fileURLToPath(
        new URL("./tests/stubs/env-dynamic-private.ts", import.meta.url),
      ),
      "$app/forms": fileURLToPath(
        new URL("./tests/stubs/app-forms.ts", import.meta.url),
      ),
      "$app/environment": fileURLToPath(
        new URL("./tests/stubs/app-environment.ts", import.meta.url),
      ),
      "$app/navigation": fileURLToPath(
        new URL("./tests/stubs/app-navigation.ts", import.meta.url),
      ),
      // WHY: docs/adr/0046-build-script-and-tooling-rules.md
      ws: fileURLToPath(
        new URL("./node_modules/ws/wrapper.mjs", import.meta.url),
      ),
    },
  },
});
