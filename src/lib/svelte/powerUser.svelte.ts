import { getContext, setContext } from "svelte";

const KEY = Symbol.for("orakl.power-user");

// WHY: docs/adr/0041-client-session-state-rules.md
export function setPowerUser(get: () => boolean): void {
  setContext(KEY, get);
}

export function isPowerUser(): boolean {
  return getContext<(() => boolean) | undefined>(KEY)?.() ?? false;
}
