import type { Snippet } from "svelte";
import type { Change } from "@/lib/sky-history.svelte";

export const skyHint = $state({ text: "" });

const HOLD_MS = 350;
const HOLD_SLOP = 8;

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export function hinted(node: HTMLElement, text: string) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const touch = matchMedia("(pointer: coarse)").matches;
  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  const show = () => queueMicrotask(() => (skyHint.text = text));
  const hide = () =>
    queueMicrotask(() => {
      if (skyHint.text === text) skyHint.text = "";
    });
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (touch) {
    let held = false;
    let x = 0;
    let y = 0;
    const cancel = () => clearTimeout(timer);
    node.addEventListener(
      "pointerdown",
      (e) => {
        held = false;
        x = e.clientX;
        y = e.clientY;
        cancel();
        timer = setTimeout(() => {
          held = true;
          show();
        }, HOLD_MS);
      },
      { signal },
    );
    node.addEventListener(
      "pointermove",
      (e) => {
        if (Math.hypot(e.clientX - x, e.clientY - y) > HOLD_SLOP) cancel();
      },
      { signal },
    );
    node.addEventListener("pointerup", cancel, { signal });
    node.addEventListener("pointercancel", cancel, { signal });
    node.addEventListener(
      "click",
      (e) => {
        if (!held) return;
        held = false;
        e.preventDefault();
        e.stopPropagation();
      },
      { signal, capture: true },
    );
    node.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
    node.style.setProperty("-webkit-touch-callout", "none");
    node.style.userSelect = "none";
  } else {
    node.addEventListener("pointerenter", show, { signal });
    node.addEventListener("focusin", show, { signal });
    node.addEventListener("pointerleave", hide, { signal });
    node.addEventListener("focusout", hide, { signal });
  }
  return {
    update: (next: string) => {
      if (skyHint.text === text) skyHint.text = next;
      text = next;
    },
    destroy: () => {
      clearTimeout(timer);
      hide();
      listeners.abort();
    },
  };
}

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export function steadySliders(node: HTMLElement) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let touched: { input: HTMLInputElement; value: string } | null = null;
  const slider = (e: Event) =>
    e.target instanceof HTMLInputElement && e.target.type === "range"
      ? e.target
      : null;
  node.addEventListener(
    "pointerdown",
    (e) => {
      const input = e.pointerType === "touch" ? slider(e) : null;
      touched = input ? { input, value: input.value } : null;
    },
    { signal, capture: true },
  );
  node.addEventListener(
    "pointercancel",
    (e) => {
      const was = touched;
      touched = null;
      if (!was || slider(e) !== was.input || was.input.value === was.value)
        return;
      was.input.value = was.value;
      was.input.dispatchEvent(new Event("input", { bubbles: true }));
    },
    { signal, capture: true },
  );
  node.addEventListener("pointerup", () => (touched = null), {
    signal,
    capture: true,
  });
  return { destroy: () => listeners.abort() };
}

const KEEP_AFTER_MS = 300;
const waiting = new Map<string, { text: string; done: () => void }>();
let keeping: ReturnType<typeof setTimeout> | undefined;

export function keepNow() {
  clearTimeout(keeping);
  for (const [store, { text, done }] of waiting) {
    try {
      localStorage.setItem(store, text);
      done();
    } catch {
      // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    }
  }
  waiting.clear();
}

export function keepSoon(store: string, text: string, done: () => void) {
  waiting.set(store, { text, done });
  clearTimeout(keeping);
  keeping = setTimeout(keepNow, KEEP_AFTER_MS);
}

export const ui = {
  compact: "px-3 py-2 font-mono text-xs font-normal",
  confirm: "gap-1.5 rounded-lg px-3 py-2 font-mono text-xs font-normal",
  hint: "text-xs leading-relaxed text-foreground-darker",
  heading: "font-serif text-xl leading-none text-foreground",
  group: "flex flex-col gap-5",
  sections:
    "flex flex-col gap-8 max-sm:gap-6 [&>section+section]:border-t [&>section+section]:border-secondary/10 [&>section+section]:pt-8 max-sm:[&>section+section]:pt-6",
  slider:
    "gap-2 [&_input]:h-2 sm:grid sm:grid-cols-[9rem_minmax(0,1fr)_7rem] sm:items-center sm:gap-x-4 sm:[&>span:first-child]:contents sm:[&_input]:order-2 sm:[&>span:first-child>span:last-child]:order-3 sm:[&>span:first-child>span:last-child]:text-right",
};

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export const skyTabs = $state<Record<string, string>>({});

export function skyTab(
  part: string,
  tabs: readonly { key: string }[],
  first: string,
): string {
  const named = skyTabs[part];
  return named && tabs.some((t) => t.key === named) ? named : first;
}

export const skyView = $state<{ view: "settings" | "history" | "save" }>({
  view: "settings",
});

const OPEN_STORE = "orakl-sky-open";
const skyOpen = $state<Record<string, boolean>>({});
try {
  Object.assign(skyOpen, JSON.parse(localStorage.getItem(OPEN_STORE) ?? "{}"));
} catch {
  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
}

export function skyFolds(part: string): Record<string, boolean> {
  return new Proxy({} as Record<string, boolean>, {
    get: (_, title) => !skyOpen[`${part}/${String(title)}`],
    set: (_, title, shut) => {
      const key = `${part}/${String(title)}`;
      if (shut) delete skyOpen[key];
      else skyOpen[key] = true;
      try {
        localStorage.setItem(OPEN_STORE, JSON.stringify(skyOpen));
      } catch {
        // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
      }
      return true;
    },
  });
}

export interface SkyTimeline {
  name: string;
  changes: readonly Change[];
  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  at: number;
  goTo(index: number): void;
  forget(): void;
}

export interface SkyPart {
  label: string;
  data(): object;
  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  load(data: never): void;
  timelines(): SkyTimeline[];
  resetLabel: string;
  resetNote: string;
  reset(): void;
  extra?: Snippet;
}

export const SKY_PART_ORDER = ["colours", "stars", "clouds", "birds"] as const;

export const skyParts = $state<{
  colours?: SkyPart;
  stars?: SkyPart;
  clouds?: SkyPart;
  birds?: SkyPart;
}>({});

export function skyText(): string {
  return JSON.stringify(
    {
      ...skyParts.clouds?.data(),
      ...(skyParts.birds ? { birds: skyParts.birds.data() } : {}),
      ...(skyParts.colours ? { colours: skyParts.colours.data() } : {}),
      ...(skyParts.stars ? { stars: skyParts.stars.data() } : {}),
    },
    null,
    2,
  );
}

export function loadSkyText(text: string) {
  const { birds, colours, stars, ...clouds } = JSON.parse(text) as {
    birds?: object;
    colours?: object;
    stars?: object;
    clouds?: unknown;
  };
  const hasClouds = Array.isArray(clouds.clouds) && clouds.clouds.length > 0;
  if (!hasClouds && !birds && !colours && !stars)
    throw new Error("not a saved sky");
  if (hasClouds) skyParts.clouds?.load(clouds as never);
  if (birds) skyParts.birds?.load(birds as never);
  if (colours) skyParts.colours?.load(colours as never);
  if (stars) skyParts.stars?.load(stars as never);
}

export function ago(at: number): string {
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86_400)} d ago`;
}
