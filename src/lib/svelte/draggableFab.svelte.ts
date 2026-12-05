import { untrack } from "svelte";

const DRAG_THRESHOLD = 4;
const EDGE_MARGIN = 16;
const SETTLE_MS = 300;

// WHY: docs/adr/0041-client-session-state-rules.md
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDerivX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  function solveXForT(x: number): number {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const dx = sampleX(t) - x;
      if (Math.abs(dx) < 1e-4) return t;
      const d = sampleDerivX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= dx / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    while (lo < hi) {
      const dx = sampleX(t) - x;
      if (Math.abs(dx) < 1e-4) break;
      if (dx > 0) hi = t;
      else lo = t;
      t = (hi + lo) / 2;
    }
    return t;
  }

  return (x: number) => sampleY(solveXForT(x));
}

const SETTLE_EASE = cubicBezier(0.32, 0.72, 0, 1);

type Vec = { x: number; y: number };

// WHY: docs/adr/0041-client-session-state-rules.md
function animateVector(
  from: Vec,
  to: Vec,
  duration: number,
  onUpdate: (v: Vec) => void,
  onComplete?: () => void,
) {
  const start = performance.now();
  let frame = requestAnimationFrame(tick);
  function tick(now: number) {
    const t = Math.min(1, (now - start) / duration);
    const e = SETTLE_EASE(t);
    onUpdate({
      x: from.x + (to.x - from.x) * e,
      y: from.y + (to.y - from.y) * e,
    });
    if (t < 1) frame = requestAnimationFrame(tick);
    else onComplete?.();
  }
  return () => cancelAnimationFrame(frame);
}

// WHY: docs/adr/0041-client-session-state-rules.md
export class DraggableFab {
  x = $state<number | null>(null);
  y = $state<number | null>(null);
  offsetX = $state(0);
  offsetY = $state(0);
  isDragging = $state(false);
  isSettling = $state(false);

  private readonly _storageKey: string;
  private _restored = false;
  private _pointerId = -1;
  private _didDrag = false;
  private _startPx = 0;
  private _startPy = 0;
  private _startBaseX = 0;
  private _startBaseY = 0;
  private _cancelSettle: (() => void) | null = null;

  constructor(storageKey: string) {
    this._storageKey = storageKey;
  }

  restore(fallback?: () => { x: number; y: number }) {
    if (this._restored) return;
    this._restored = true;
    try {
      const raw = sessionStorage.getItem(this._storageKey);
      if (raw) {
        const p = JSON.parse(raw) as { x: number; y: number };
        this.x = p.x;
        this.y = p.y;
        return;
      }
    } catch {}
    if (fallback) {
      const p = fallback();
      this.x = p.x;
      this.y = p.y;
    }
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  clampToViewport(
    el: HTMLElement,
    vw: number,
    vh: number,
    margin = EDGE_MARGIN,
  ) {
    untrack(() => {
      if (this.x === null || this.y === null) return;
      const bw = el.offsetWidth || 56;
      const bh = el.offsetHeight || 56;
      const clampedX = Math.max(margin, Math.min(vw - bw - margin, this.x));
      const clampedY = Math.max(margin, Math.min(vh - bh - margin, this.y));
      if (clampedX !== this.x) this.x = clampedX;
      if (clampedY !== this.y) this.y = clampedY;
    });
  }

  onPointerDown(e: PointerEvent) {
    if (this._pointerId !== -1) return;
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();

    if (this._cancelSettle) {
      // WHY: docs/adr/0041-client-session-state-rules.md
      this._cancelSettle();
      this._cancelSettle = null;
      this.isSettling = false;
      this.x = rect.left;
      this.y = rect.top;
      this.offsetX = 0;
      this.offsetY = 0;
    }

    this._pointerId = e.pointerId;
    this.isDragging = true;
    this._didDrag = false;
    this._startBaseX = this.x ?? rect.left;
    this._startBaseY = this.y ?? rect.top;
    this._startPx = e.clientX;
    this._startPy = e.clientY;
    el.setPointerCapture(e.pointerId);
  }

  onPointerMove(e: PointerEvent): boolean {
    if (e.pointerId !== this._pointerId || !this.isDragging) return false;
    const dx = e.clientX - this._startPx;
    const dy = e.clientY - this._startPy;
    const crossedThreshold =
      !this._didDrag && Math.hypot(dx, dy) > DRAG_THRESHOLD;
    if (crossedThreshold) this._didDrag = true;
    this.offsetX = dx;
    this.offsetY = dy;
    return crossedThreshold;
  }

  onPointerUp(e: PointerEvent): "tap" | "drag" | "ignored" {
    if (e.pointerId !== this._pointerId) return "ignored";
    const el = e.currentTarget as HTMLElement;
    this._pointerId = -1;
    this.isDragging = false;

    if (!this._didDrag) {
      this.offsetX = 0;
      this.offsetY = 0;
      return "tap";
    }

    this._snapToEdge(el);
    return "drag";
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  forceEnd(el: HTMLElement | undefined) {
    if (this._pointerId === -1) return;
    this._pointerId = -1;
    this.isDragging = false;
    if (!this._didDrag || !el) {
      this.offsetX = 0;
      this.offsetY = 0;
      return;
    }
    this._snapToEdge(el);
  }

  private _snapToEdge(el: HTMLElement, margin = EDGE_MARGIN) {
    const bw = el.offsetWidth;
    const bh = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const curX = this._startBaseX + this.offsetX;
    const curY = this._startBaseY + this.offsetY;
    const cx = curX + bw / 2;
    const cy = curY + bh / 2;

    type Candidate = { d: number; snap: () => Vec };
    const candidates: Candidate[] = [
      {
        d: cx,
        snap: () => ({
          x: margin,
          y: Math.max(margin, Math.min(vh - bh - margin, curY)),
        }),
      },
      {
        d: vw - cx,
        snap: () => ({
          x: vw - bw - margin,
          y: Math.max(margin, Math.min(vh - bh - margin, curY)),
        }),
      },
      {
        d: cy,
        snap: () => ({
          x: Math.max(margin, Math.min(vw - bw - margin, curX)),
          y: margin,
        }),
      },
      {
        d: vh - cy,
        snap: () => ({
          x: Math.max(margin, Math.min(vw - bw - margin, curX)),
          y: vh - bh - margin,
        }),
      },
    ];
    const target = candidates.reduce((a, b) => (a.d < b.d ? a : b)).snap();

    // WHY: docs/adr/0041-client-session-state-rules.md
    this.x = curX;
    this.y = curY;
    this.offsetX = 0;
    this.offsetY = 0;

    this.isSettling = true;
    this._cancelSettle?.();
    this._cancelSettle = animateVector(
      { x: 0, y: 0 },
      { x: target.x - curX, y: target.y - curY },
      SETTLE_MS,
      (v) => {
        this.offsetX = v.x;
        this.offsetY = v.y;
      },
      () => {
        this.x = target.x;
        this.y = target.y;
        this.offsetX = 0;
        this.offsetY = 0;
        this.isSettling = false;
        this._cancelSettle = null;
      },
    );

    try {
      sessionStorage.setItem(this._storageKey, JSON.stringify(target));
    } catch {}
  }

  // WHY: docs/adr/0041-client-session-state-rules.md
  style(cursor: string): string {
    const transform = `transform:translate(${this.offsetX}px,${this.offsetY}px);`;
    if (this.x !== null && this.y !== null) {
      return `position:fixed; left:${this.x}px; top:${this.y}px; right:auto; bottom:auto; ${transform} transition:none; touch-action:none; cursor:${cursor};`;
    }
    return `${transform} transition:none; touch-action:none; cursor:${cursor};`;
  }
}
