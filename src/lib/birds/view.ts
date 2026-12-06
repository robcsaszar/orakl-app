// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export interface View {
  w: number;
  h: number;
  f: number;
}

export const Z_NEAR = 3;

export function focalFor(width: number): number {
  return Math.min(960, Math.max(480, width * 0.7));
}

export function makeView(w: number, h: number): View {
  return { w, h, f: focalFor(w) };
}

export function halfWidthAt(v: View, z: number): number {
  return (z * v.w) / (2 * v.f);
}

export function worldYAt(v: View, z: number, frac: number): number {
  return (z * (0.5 - frac) * v.h) / v.f;
}

export function project(
  v: View,
  x: number,
  y: number,
  z: number,
  out: Float32Array | number[],
  at = 0,
): void {
  const s = v.f / z;
  out[at] = v.w / 2 + x * s;
  out[at + 1] = v.h / 2 - y * s;
}
