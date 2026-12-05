import type { SkyPhase } from "@orakl/shared";
import { SKY_PHASES } from "@orakl/shared";

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md

type Listener = (phase: SkyPhase) => void;

const PHASE_SET = new Set<string>(SKY_PHASES);
const listeners = new Set<Listener>();
let observing = false;
let current: SkyPhase | undefined;

function readPhase(): SkyPhase | undefined {
  if (typeof document === "undefined") return undefined;
  const p = document.documentElement.dataset.skyPhase;
  return p && PHASE_SET.has(p) ? (p as SkyPhase) : undefined;
}

function ensureObserver() {
  if (observing || typeof document === "undefined") return;
  observing = true;
  current = readPhase();
  const obs = new MutationObserver(() => {
    const p = readPhase();
    if (p && p !== current) {
      current = p;
      for (const l of listeners) l(p);
    }
  });
  obs.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-sky-phase"],
  });
}

export function subscribeSkyPhase(cb: Listener): () => void {
  ensureObserver();
  listeners.add(cb);
  if (current) cb(current);
  return () => {
    listeners.delete(cb);
  };
}
