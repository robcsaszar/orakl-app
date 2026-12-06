import { current } from "./current.svelte";
import type { SkyCue } from "./engine";

export function skyCue(cue: SkyCue): void {
  current.runner?.cue(cue);
}
