import type { SkyDriver } from "./driver";

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export const current = $state<{ runner: SkyDriver | null }>({ runner: null });
