import type { SkyPhase } from "@orakl/shared";
import type { Flock } from "./flock";
import type { ModifierId } from "./modifiers";
import type { PhaseTune } from "./phases";
import { halfWidthAt, type View, worldYAt, Z_NEAR } from "./view";

export type EventKind = "skein" | "murmuration" | "soar" | "raptor";

export interface SkyEvent {
  readonly kind: EventKind;
  readonly flock: Flock;
  readonly flocks: readonly Flock[];
  readonly maxLife: number;
  readonly mods: readonly ModifierId[];
  readonly label: string;
  done: boolean;
  update(dt: number): void;
  retire(): void;
}

export interface EventOptions {
  count: number;
  depth: [number, number];
  phase: SkyPhase;
  tune: PhaseTune;
  mods: readonly ModifierId[];
  dir?: number;
  station?: [number, number, number];
  wind: [number, number];
}

const VIEW_MARGIN = 3;

export function anyVisible(e: SkyEvent, view: View): boolean {
  for (const f of e.flocks) {
    for (let i = 0; i < f.n; i++) {
      const z = f.pz[i];
      if (z < Z_NEAR) continue;
      const hw = halfWidthAt(view, z) + VIEW_MARGIN;
      if (Math.abs(f.px[i]) > hw) continue;
      const hh = worldYAt(view, z, 0) + VIEW_MARGIN;
      if (Math.abs(f.py[i]) > hh) continue;
      return true;
    }
  }
  return false;
}

export interface EventSpec {
  kind: EventKind;
  weight: number;
  count?: [number, number];
  depth?: [number, number];
  exact?: boolean;
  mods?: ModifierId[];
}

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
const TILT = (40 * Math.PI) / 180;
export const UP_X = 0;
export const UP_Y = Math.cos(TILT);
export const UP_Z = -Math.sin(TILT);

export function basis(
  vx: number,
  vy: number,
  vz: number,
  out: Float32Array,
): void {
  let len = Math.hypot(vx, vy, vz);
  let fx: number;
  let fy: number;
  let fz: number;
  if (len < 1e-6) {
    fx = 1;
    fy = 0;
    fz = 0;
  } else {
    fx = vx / len;
    fy = vy / len;
    fz = vz / len;
  }
  let rx = fy * UP_Z - fz * UP_Y;
  let ry = fz * UP_X - fx * UP_Z;
  let rz = fx * UP_Y - fy * UP_X;
  len = Math.hypot(rx, ry, rz);
  if (len < 1e-6) {
    rx = 0;
    ry = 0;
    rz = 1;
  } else {
    rx /= len;
    ry /= len;
    rz /= len;
  }
  out[0] = fx;
  out[1] = fy;
  out[2] = fz;
  out[3] = rx;
  out[4] = ry;
  out[5] = rz;
  out[6] = ry * fz - rz * fy;
  out[7] = rz * fx - rx * fz;
  out[8] = rx * fy - ry * fx;
}
