// WHY: docs/adr/0046-build-script-and-tooling-rules.md
import { build } from "vite";

await build({
  configFile: false,
  logLevel: "info",
  build: {
    ssr: "src/lib/ws-entry.ts",
    outDir: "build",
    emptyOutDir: false,
    target: "node22",
    minify: false,
    rollupOptions: {
      output: { entryFileNames: "solo-ws.mjs", format: "es" },
    },
  },
});

console.log("[build-ws-server] wrote build/solo-ws.mjs");
