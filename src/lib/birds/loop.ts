import type { SkyPhase } from "@orakl/shared";
import {
  BirdEngine,
  type EngineOptions,
  type LiveEvent,
  type NextEvent,
} from "./engine";
import type { EventSpec, SkyEvent } from "./event";
import type { ModifierId } from "./modifiers";
import { BirdRenderer, type Ctx2D } from "./render";
import type { BirdSettings } from "./settings";

const STEP = 1 / 60;
const MAX_FRAME = 0.1;
const MAX_STEPS = 8;
const GOVERN_SLOW = 11;
const GOVERN_FAST = 5;

export interface SkyStats {
  events: number;
  birds: number;
  drawn: number;
  ms: number;
  captions: string[];
  sentences: string[];
  live: LiveEvent[];
  next: NextEvent[];
}

export interface Surface {
  width: number;
  height: number;
}

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export class SkyLoop {
  readonly engine: BirdEngine;
  readonly renderer = new BirdRenderer();
  speed = 1;
  frameMs = 0;
  allowed = true;
  private paused = false;
  private readonly surface: Surface;
  private readonly ctx: Ctx2D;
  private frames = 0;
  private dpr = 1;
  private raf = 0;
  private wake: ReturnType<typeof setTimeout> | undefined;
  private running = false;
  private lastTs = 0;
  private acc = 0;
  private readonly raf$: (cb: (ts: number) => void) => number;
  private readonly cancel$: (id: number) => void;

  constructor(surface: Surface, ctx: Ctx2D, options: EngineOptions) {
    this.surface = surface;
    this.ctx = ctx;
    this.engine = new BirdEngine(options);
    this.frame = this.frame.bind(this);
    // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    const g = globalThis as {
      requestAnimationFrame?: typeof requestAnimationFrame;
    };
    if (typeof g.requestAnimationFrame === "function") {
      this.raf$ = (cb) => requestAnimationFrame(cb);
      this.cancel$ = (id) => cancelAnimationFrame(id);
    } else {
      this.raf$ = (cb) =>
        setTimeout(() => cb(performance.now()), 16) as unknown as number;
      this.cancel$ = (id) =>
        clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
    }
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get events(): readonly SkyEvent[] {
    return this.engine.events;
  }

  get stats(): SkyStats {
    return {
      events: this.engine.events.length,
      birds: this.engine.birdCount,
      drawn: this.renderer.drawn,
      ms: this.frameMs,
      captions: this.engine.captions,
      sentences: this.engine.sentences,
      live: this.engine.live(),
      next: this.engine.upcoming(),
    };
  }

  draw(): void {
    const e = this.engine;
    this.renderer.scale = e.scale;
    this.renderer.draw(this.ctx, e.view, this.dpr, e.events, e.palette);
  }

  resize(width: number, height: number, dpr: number): void {
    if (width < 1 || height < 1) return;
    const ratio = Math.min(2, dpr || 1);
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    if (
      w === this.surface.width &&
      h === this.surface.height &&
      ratio === this.dpr
    )
      return;
    this.dpr = ratio;
    this.surface.width = w;
    this.surface.height = h;
    this.engine.setView(width, height);
    this.draw();
  }

  setPhase(phase: SkyPhase): void {
    this.engine.setPhase(phase);
    if (!this.running) this.resume();
  }

  resume(): void {
    if (!this.allowed) return;
    const idle = this.engine.idleFor;
    if (idle > 0) this.sleep(idle);
    else this.start();
  }

  stop(): void {
    this.running = false;
    this.cancel$(this.raf);
    clearTimeout(this.wake);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused && !this.running) this.resume();
  }

  setAuto(on: boolean): void {
    this.engine.auto = on;
    if (!this.running) this.resume();
  }

  spawn(spec: EventSpec, mods?: ModifierId[]): SkyEvent {
    const e = this.engine.spawn(spec, mods);
    if (!this.running) this.resume();
    return e;
  }

  clear(): void {
    this.engine.clear();
    this.draw();
  }

  setSettings(settings: BirdSettings): void {
    this.engine.setSettings(settings);
    this.wakeUp();
  }

  retire(id: number): void {
    this.engine.retire(id);
  }

  sendNext(index: number): void {
    this.engine.sendNext(index);
    this.wakeUp();
  }

  replay(): void {
    this.engine.replay();
    this.wakeUp();
  }

  private wakeUp(): void {
    if (this.running) return;
    this.draw();
    this.resume();
  }

  private start(): void {
    if (this.running || !this.allowed) return;
    clearTimeout(this.wake);
    this.running = true;
    this.lastTs = 0;
    this.acc = 0;
    this.raf = this.raf$(this.frame);
  }

  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  private govern(): void {
    if (++this.frames % 120 !== 0) return;
    const e = this.engine;
    if (this.frameMs > GOVERN_SLOW) e.setBudget(e.budget * 0.8);
    else if (this.frameMs < GOVERN_FAST && e.budget < 1)
      e.setBudget(e.budget * 1.15);
  }

  private sleep(seconds: number): void {
    clearTimeout(this.wake);
    if (!Number.isFinite(seconds)) return;
    this.wake = setTimeout(() => {
      this.engine.step(seconds);
      this.start();
    }, seconds * 1000);
  }

  private frame(ts: number): void {
    if (!this.running) return;
    const t0 = performance.now();
    const elapsed = this.lastTs
      ? Math.min(MAX_FRAME, (ts - this.lastTs) / 1000)
      : STEP;
    // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    let moved = this.paused || !this.lastTs;
    this.lastTs = ts;
    if (!this.paused) {
      this.acc += elapsed * this.speed;
      let n = 0;
      while (this.acc >= STEP && n < MAX_STEPS) {
        this.engine.step(STEP);
        this.acc -= STEP;
        n++;
      }
      if (this.acc > STEP) this.acc = 0;
      moved ||= n > 0;
    }
    if (moved) this.draw();
    this.frameMs = this.frameMs * 0.9 + (performance.now() - t0) * 0.1;
    this.govern();
    if (!this.paused && this.engine.idleFor > 0) {
      this.running = false;
      this.sleep(this.engine.idleFor);
      return;
    }
    this.raf = this.raf$(this.frame);
  }
}
