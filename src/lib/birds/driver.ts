import type { SkyPhase } from "@orakl/shared";
import type { SkyCue, SkySnapshot } from "./engine";
import type { EventSpec } from "./event";
import type { SkyStats } from "./loop";
import type { ModifierId } from "./modifiers";
import type { BirdSettings } from "./settings";

export interface SkyDriver {
  readonly stats: SkyStats;
  speed: number;
  resize(width: number, height: number): void;
  setPhase(phase: SkyPhase): void;
  resume(): void;
  stop(): void;
  draw(): void;
  setPaused(paused: boolean): void;
  setAuto(on: boolean): void;
  spawn(spec: EventSpec, mods?: ModifierId[]): void;
  clear(): void;
  setSettings(settings: BirdSettings): void;
  retire(id: number): void;
  sendNext(index: number): void;
  replay(): void;
  watch(every: number): void;
  setWind(x: number, z: number): void;
  cue(cue: SkyCue): void;
  snapshot(): Promise<SkySnapshot>;
  dispose(): void;
}

export type ToWorker =
  | {
      type: "init";
      canvas: OffscreenCanvas;
      seed: number;
      wind: [number, number];
      width: number;
      height: number;
      dpr: number;
      phase: SkyPhase;
      small: boolean;
    }
  | { type: "resize"; width: number; height: number; dpr: number }
  | { type: "phase"; phase: SkyPhase }
  | { type: "allowed"; allowed: boolean }
  | { type: "resume" }
  | { type: "stop" }
  | { type: "draw" }
  | { type: "paused"; paused: boolean }
  | { type: "auto"; on: boolean }
  | { type: "speed"; speed: number }
  | { type: "spawn"; spec: EventSpec; mods?: ModifierId[] }
  | { type: "clear" }
  | { type: "settings"; settings: BirdSettings }
  | { type: "retire"; id: number }
  | { type: "sendNext"; index: number }
  | { type: "replay" }
  | { type: "watch"; every: number }
  | { type: "wind"; x: number; z: number }
  | { type: "cue"; cue: SkyCue }
  | { type: "snapshot"; id: number };

export type FromWorker =
  | { type: "stats"; stats: SkyStats }
  | { type: "snapshot"; id: number; snapshot: SkySnapshot };
