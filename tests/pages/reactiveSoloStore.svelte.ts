import { createSoloModeStore } from "@/lib/soloMode.store.js";

// WHY: docs/adr/0045-test-suite-rules.md
export function makeReactiveSoloStore(
  ...args: Parameters<typeof createSoloModeStore>
) {
  const store = $state(createSoloModeStore(...args));
  return store;
}
