import type { SkyPhase } from "@orakl/shared";
import { SKY_PHASES } from "@orakl/shared";
import {
  anyVisible,
  type EventKind,
  type EventOptions,
  type EventSpec,
  type SkyEvent,
} from "./event";
import {
  eventLabel,
  eventSentence,
  type ModifierId,
  rollModifiers,
} from "./modifiers";
import { Murmuration } from "./murmuration";
import type { Scenario } from "./phases";
import { Raptor } from "./raptor";
import type { Palette } from "./render";
import { mulberry32, type Rng } from "./rng";
import { mix } from "./seed";
import {
  type BirdSettings,
  defaultBirdSettings,
  type KindLimits,
  RANGES,
} from "./settings";

import { Skein } from "./skein";
import { Soar } from "./soar";
import { makeView, project, type View } from "./view";

export interface EngineOptions {
  width: number;
  height: number;
  phase?: SkyPhase;
  small?: boolean;
  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  seed?: number;
  month?: number;
  clock?: () => number;
  wind?: [number, number];
  settings?: BirdSettings;
}

export interface LiveEvent {
  id: number;
  kind: EventKind;
  label: string;
  sentence: string;
  age: number;
  birds: number;
  x: number;
  y: number;
  leaving: boolean;
}

export interface NextEvent {
  kind: EventKind;
  label: string;
  in: number;
  birds: number;
}

export type SkyCue =
  | { type: "reveal"; correct: boolean }
  | { type: "lobby"; players: number };

export interface SkySnapshot {
  seed: number;
  phase: SkyPhase;
  month: number;
  wind: [number, number];
  budget: number;
  time: number;
  events: { kind: EventKind; mods: readonly ModifierId[]; age: number }[];
}

interface Planned {
  at: number;
  spec: EventSpec;
  mods: ModifierId[];
  count: number;
  seed: number;
}

export { RANGES };

const HARD_CAP = 2.5;
const PALETTE_EASE = 1.5;
const HOUR = 3600;
export const MIN_BUDGET = 0.35;

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export class BirdEngine {
  view: View;
  readonly events: SkyEvent[] = [];
  readonly palette: Palette;
  auto = true;
  readonly seed: number;
  readonly month: number;
  budget: number;
  private wind: [number, number];
  private settings: BirdSettings;
  private last: {
    spec: EventSpec;
    mods: ModifierId[];
    count: number;
    rng: Rng;
  } | null = null;
  private readonly ids: number[] = [];
  private nextId = 1;
  private readonly ages: number[] = [];
  private readonly retired: boolean[] = [];
  private pending: SkyPhase | null = null;
  private skeinDir = 1;
  private readonly rng: Rng;
  private phase: SkyPhase;
  private scenario: Scenario;
  private target: Palette;
  private time: number;
  private timeline: Planned[] = [];
  private timelineHour = -1;
  private firstIn = Number.POSITIVE_INFINITY;

  constructor(o: EngineOptions) {
    this.view = makeView(o.width, o.height);
    const clock = o.clock ?? (() => Date.now() / 1000);
    this.time = clock();
    this.seed = o.seed ?? (Math.random() * 2 ** 32) >>> 0;
    this.rng = mulberry32(mix(this.seed, 0x1ead));
    this.month = o.month ?? new Date(this.time * 1000).getMonth();
    this.budget = o.small ? 0.6 : 1;
    this.wind = o.wind ?? [0, 0];
    this.phase = o.phase ?? "noon";
    this.settings = o.settings ?? defaultBirdSettings();
    this.scenario = this.settings.scenarios[this.phase];
    this.target = this.settings.palettes[this.phase];
    const p = this.target;
    this.palette = {
      body: [p.body[0], p.body[1], p.body[2]],
      fog: [p.fog[0], p.fog[1], p.fog[2]],
      lit: p.lit,
    };
    this.applyPhase(this.phase);
  }

  setView(width: number, height: number): void {
    this.view = makeView(width, height);
  }

  setWind(x: number, z: number): void {
    this.wind = [x, z];
  }

  get scale(): number {
    return this.settings.scale;
  }

  clear(): void {
    this.dropAll();
  }

  setSettings(settings: BirdSettings): void {
    this.settings = settings;
    this.scenario = settings.scenarios[this.pending ?? this.phase];
    this.target = settings.palettes[this.pending ?? this.phase];
    this.timelineHour = -1;
    this.plan();
  }

  private odds(kind: EventKind) {
    return {
      one: this.settings.twistShare[kind],
      two: this.settings.twoTwists,
      weights: this.settings.twists,
    };
  }

  live(): LiveEvent[] {
    const pt = [0, 0];
    return this.events.map((e, i) => {
      const f = e.flock;
      let x = 0;
      let y = 0;
      let z = 0;
      const n = Math.min(f.n, 64);
      for (let k = 0; k < n; k++) {
        x += f.px[k] as number;
        y += f.py[k] as number;
        z += f.pz[k] as number;
      }
      project(this.view, x / n, y / n, Math.max(1, z / n), pt);
      return {
        id: this.ids[i] as number,
        kind: e.kind,
        label: e.label,
        sentence: eventSentence(e.kind, e.mods),
        age: this.ages[i] as number,
        birds: e.flocks.reduce((sum, flock) => sum + flock.n, 0),
        x: pt[0] as number,
        y: pt[1] as number,
        leaving: (this.retired[i] as boolean) || e.done,
      };
    });
  }

  upcoming(limit = 3): NextEvent[] {
    if (!this.auto || this.pending !== null) return [];
    return this.timeline.slice(0, limit).map((p) => ({
      kind: p.spec.kind,
      label: eventLabel(p.spec.kind, p.mods),
      in: p.at - this.time,
      birds: this.finalCount(p.spec, p.count, p.mods),
    }));
  }

  sendNext(index: number): void {
    const p = this.timeline[index];
    if (!p) return;
    this.timeline.splice(0, index + 1);
    this.dropAll();
    this.spawnPlanned(p);
  }

  retire(id: number): void {
    const i = this.ids.indexOf(id);
    if (i >= 0) this.retireAt(i);
  }

  replay(): void {
    if (!this.last) return;
    this.dropAll();
    const { spec, mods, count, rng } = this.last;
    this.build(spec, mods, count, rng.clone());
  }

  private dropAll(): void {
    this.events.length = 0;
    this.ids.length = 0;
    this.ages.length = 0;
    this.retired.length = 0;
  }

  setBudget(b: number): void {
    this.budget = Math.min(1, Math.max(MIN_BUDGET, b));
  }

  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  setPhase(phase: SkyPhase): void {
    if (phase === this.phase && this.pending === null) return;
    this.target = this.settings.palettes[phase];
    if (this.events.length === 0) {
      this.applyPhase(phase);
      return;
    }
    this.pending = phase;
    for (let i = 0; i < this.events.length; i++) this.retireAt(i);
  }

  private applyPhase(phase: SkyPhase): void {
    this.pending = null;
    this.phase = phase;
    this.scenario = this.settings.scenarios[phase];
    const phaseRng = mulberry32(mix(this.seed, SKY_PHASES.indexOf(phase), 7));
    this.skeinDir = phaseRng.sign();
    this.timelineHour = -1;
    this.plan();
    // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    const next = this.timeline[0];
    const first = this.scenario.first;
    this.firstIn =
      this.scenario.events.length === 0 ||
      !(this.scenario.perHour > 0) ||
      !this.birdDay
        ? Number.POSITIVE_INFINITY
        : next && next.at - this.time <= first[1]
          ? Number.POSITIVE_INFINITY
          : this.rng.range(first[0], first[1]);
  }

  private plan(): void {
    const hour = Math.floor(this.time / HOUR);
    if (hour === this.timelineHour) return;
    this.timelineHour = hour;
    this.timeline = [];
    const sc = this.scenario;
    if (sc.events.length === 0 || !(sc.perHour > 0) || !this.birdDay) return;
    const gap = HOUR / sc.perHour;
    const rng = mulberry32(
      mix(this.seed, SKY_PHASES.indexOf(this.phase), hour, this.month),
    );
    let t = rng.range(sc.first[0], sc.first[1]);
    while (t < HOUR) {
      const spec = this.pick(rng);
      const mods = rollModifiers(
        spec.kind,
        this.phase,
        rng,
        this.month,
        this.odds(spec.kind),
      );
      this.timeline.push({
        at: hour * HOUR + t,
        spec,
        mods,
        count: this.baseCount(spec, rng),
        seed: rng.int(0, 2 ** 31 - 1),
      });
      // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
      t += Math.max(1, rng.range(gap * 0.5, gap * 1.5));
    }
    this.timeline = this.timeline.filter((e) => e.at > this.time);
  }

  private retireAt(i: number): void {
    if (this.retired[i]) return;
    this.retired[i] = true;
    this.events[i].retire();
  }

  get captions(): string[] {
    return this.events.map((e) => e.label);
  }

  get sentences(): string[] {
    return this.events.map((e) => eventSentence(e.kind, e.mods));
  }

  get birdCount(): number {
    let n = 0;
    for (const e of this.events) for (const f of e.flocks) n += f.n;
    return n;
  }

  get idleFor(): number {
    if (this.events.length > 0) return 0;
    if (this.pending !== null) return 0;
    if (!this.auto) return Number.POSITIVE_INFINITY;
    const next = this.timeline[0];
    const planned = next ? next.at - this.time : Number.POSITIVE_INFINITY;
    const idle = Math.min(this.firstIn, planned);
    if (!Number.isFinite(idle) && this.scenario.events.length > 0) {
      return (this.timelineHour + 1) * HOUR - this.time + 0.01;
    }
    return Math.max(0, idle);
  }

  step(dt: number): void {
    this.time += dt;
    this.easePalette(dt);
    for (let i = this.events.length - 1; i >= 0; i--) {
      const e = this.events[i];
      e.update(dt);
      this.ages[i] += dt;
      if (this.ages[i] > e.maxLife) this.retireAt(i);
      // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
      const over = e.done || this.retired[i];
      if (
        (over && !anyVisible(e, this.view)) ||
        this.ages[i] > e.maxLife * HARD_CAP
      ) {
        this.events.splice(i, 1);
        this.ids.splice(i, 1);
        this.ages.splice(i, 1);
        this.retired.splice(i, 1);
      }
    }
    if (this.pending !== null) {
      if (this.events.length === 0) this.applyPhase(this.pending);
      return;
    }
    if (!this.auto) return;
    this.plan();
    const room = this.events.length === 0;
    if (Number.isFinite(this.firstIn)) {
      this.firstIn -= dt;
      if (this.firstIn <= 0) {
        this.firstIn = Number.POSITIVE_INFINITY;
        if (room) this.spawn();
      }
    }
    while (this.timeline.length > 0 && this.timeline[0].at <= this.time) {
      const e = this.timeline.shift() as Planned;
      if (this.events.length === 0) this.spawnPlanned(e);
    }
  }

  private easePalette(dt: number): void {
    const k = Math.min(1, dt / PALETTE_EASE);
    const p = this.palette;
    const t = this.target;
    for (let i = 0; i < 3; i++) {
      p.body[i] += (t.body[i] - p.body[i]) * k;
      p.fog[i] += (t.fog[i] - p.fog[i]) * k;
    }
    p.lit += (t.lit - p.lit) * k;
  }

  private pick(rng: Rng): EventSpec {
    const specs = this.scenario.events;
    const weight = (s: EventSpec) =>
      s.weight * (this.settings.seasons[s.kind]?.[this.month % 12] ?? 1);
    let total = 0;
    for (const s of specs) total += weight(s);
    let r = rng.range(0, total);
    for (const s of specs) {
      r -= weight(s);
      if (r <= 0) return s;
    }
    return specs[specs.length - 1];
  }

  private limit(kind: EventKind): KindLimits {
    const hard = RANGES[kind];
    const own = this.settings.limits[kind] ?? hard;
    const within = (
      pair: [number, number],
      [lo, hi]: [number, number],
    ): [number, number] => {
      const a = Math.min(hi, Math.max(lo, Math.min(pair[0], pair[1])));
      const b = Math.min(hi, Math.max(lo, Math.max(pair[0], pair[1])));
      return [a, b];
    };
    return {
      count: within(own.count, hard.count),
      depth: within(own.depth, hard.depth),
    };
  }

  // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
  private get birdDay(): boolean {
    const days = this.scenario.days ?? 1;
    if (days >= 1) return true;
    return (
      mulberry32(
        mix(this.seed, SKY_PHASES.indexOf(this.phase), 0xda75),
      ).next() < days
    );
  }

  private baseCount(spec: EventSpec, rng: Rng): number {
    // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    const [lo, hi] = spec.count ?? this.limit(spec.kind).count;
    return rng.int(lo, hi);
  }

  private finalCount(
    spec: EventSpec,
    base: number,
    mods: ModifierId[],
  ): number {
    let n = base;
    if (!spec.exact) n = Math.round(n * this.budget);
    if (spec.kind === "murmuration") {
      n = Math.round(n * this.scenario.tune.murmuration.size);
      if (mods.includes("giant")) n *= 2;
    }
    if (spec.kind === "soar" && mods.includes("frenzy")) {
      n = Math.round(n * 1.5);
    }
    // WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
    const [lo, hi] = (spec.count ? RANGES[spec.kind] : this.limit(spec.kind))
      .count;
    return Math.min(hi, Math.max(lo, n));
  }

  private build(
    spec: EventSpec,
    mods: ModifierId[],
    count: number,
    rng: Rng,
  ): SkyEvent {
    const [near, far] = (spec.depth ? RANGES[spec.kind] : this.limit(spec.kind))
      .depth;
    const clampZ = (z: number) => Math.min(far, Math.max(near, z));
    const [lo, hi] = spec.depth ?? [near, far];
    const o: EventOptions = {
      count: this.finalCount(spec, count, mods),
      depth: [clampZ(lo), clampZ(hi)],
      phase: this.phase,
      tune: this.scenario.tune,
      mods,
      dir: spec.kind === "skein" ? this.skeinDir : undefined,
      wind: this.wind,
    };
    let e: SkyEvent;
    switch (spec.kind) {
      case "skein":
        e = new Skein(this.view, rng, o);
        break;
      case "murmuration":
        e = new Murmuration(this.view, rng, o);
        break;
      case "soar":
        e = new Soar(this.view, rng, o);
        break;
      case "raptor":
        e = new Raptor(this.view, rng, o);
        break;
    }
    this.events.push(e);
    this.ids.push(this.nextId++);
    this.ages.push(0);
    this.retired.push(false);
    return e;
  }

  private spawnPlanned(p: Planned): SkyEvent {
    return this.build(p.spec, p.mods, p.count, mulberry32(p.seed));
  }

  spawn(
    spec: EventSpec = this.pick(this.rng),
    forced?: ModifierId[],
  ): SkyEvent {
    this.dropAll();
    const mods =
      forced ??
      spec.mods ??
      rollModifiers(
        spec.kind,
        this.phase,
        this.rng,
        this.month,
        this.odds(spec.kind),
      );
    const count = this.baseCount(spec, this.rng);
    this.last = { spec, mods, count, rng: this.rng.clone() };
    return this.build(spec, mods, count, this.rng);
  }

  cue(cue: SkyCue): void {
    for (const e of this.events) {
      if (cue.type === "reveal" && e instanceof Murmuration) {
        e.react(cue.correct ? "lift" : "jink");
        return;
      }
      if (cue.type === "lobby" && e instanceof Soar) {
        e.setWanted(cue.players);
        return;
      }
    }
  }

  snapshot(): SkySnapshot {
    return {
      seed: this.seed,
      phase: this.phase,
      month: this.month,
      wind: [this.wind[0], this.wind[1]],
      budget: this.budget,
      time: this.time,
      events: this.events.map((e, i) => ({
        kind: e.kind,
        mods: e.mods,
        age: this.ages[i],
      })),
    };
  }
}
