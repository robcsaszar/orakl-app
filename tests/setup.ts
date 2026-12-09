import "@testing-library/jest-dom/vitest";

// WHY: docs/adr/0045-test-suite-rules.md
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

// WHY: docs/adr/0045-test-suite-rules.md
for (const name of ["showPopover", "hidePopover", "togglePopover"] as const) {
  if (typeof HTMLElement === "undefined") break;
  if (!(name in HTMLElement.prototype)) {
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      writable: true,
      value: () => {},
    });
  }
}

// WHY: docs/adr/0045-test-suite-rules.md
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList;
}

// WHY: docs/adr/0045-test-suite-rules.md
if (typeof Element !== "undefined" && !Element.prototype.animate) {
  Element.prototype.animate = () =>
    ({
      finished: Promise.resolve(undefined as unknown as Animation),
      cancel: () => {},
      play: () => {},
      pause: () => {},
      reverse: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as Animation;
}
