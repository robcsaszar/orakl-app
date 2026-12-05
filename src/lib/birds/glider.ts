import { UP_Y, UP_Z } from "./event";

// WHY: docs/adr/0040-sky-and-bird-rendering-rules.md
export const E2_Y = UP_Z;
export const E2_Z = -UP_Y;

export function planeW(y: number, z: number): number {
  return y * E2_Y + z * E2_Z;
}

export function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  else if (r <= -Math.PI) r += Math.PI * 2;
  return r;
}

export function orbitHeading(
  u: number,
  w: number,
  cu: number,
  cw: number,
  radius: number,
  s: number,
): number {
  const du = cu - u;
  const dw = cw - w;
  const dist = Math.hypot(du, dw) || 1e-6;
  const toCentre = Math.atan2(dw, du);
  const off = (Math.PI / 2) * Math.min(1.4, radius / dist);
  return toCentre + s * off;
}

export function seekHeading(
  u: number,
  w: number,
  tu: number,
  tw: number,
): number {
  return Math.atan2(tw - w, tu - u);
}

export function steer(
  heading: number,
  desired: number,
  turn: number,
  maxTurn: number,
  dt: number,
): number {
  const want = Math.max(
    -maxTurn,
    Math.min(maxTurn, wrapAngle(desired - heading) * 1.5),
  );
  return turn + (want - turn) * Math.min(1, 2.5 * dt);
}
