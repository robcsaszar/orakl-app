import type { Rng } from "./rng";
import { halfWidthAt, type View, worldYAt } from "./view";

export interface CrossingOptions {
  depth: [number, number];
  speed: number;
  band: [number, number];
  bandEnd?: [number, number];
  wobble: number;
  margin: number;
  exitMargin?: number;
  dir?: number;
}

export class Crossing {
  readonly dir: number;
  readonly speed: number;
  readonly depth: number;
  readonly duration: number;
  private readonly sx: number;
  private readonly sy: number;
  private readonly sz: number;
  private readonly dx: number;
  private readonly dy: number;
  private readonly dz: number;
  private readonly wobble: number;
  private readonly w1: number;
  private readonly w2: number;
  private readonly exitX: number;
  private readonly p0 = new Float32Array(3);
  private readonly p1 = new Float32Array(3);

  constructor(view: View, rng: Rng, o: CrossingOptions) {
    this.dir = o.dir ?? rng.sign();
    this.speed = o.speed;
    this.depth = rng.range(o.depth[0], o.depth[1]);
    const z1 = this.depth * rng.range(0.85, 1.15);
    const hw0 = halfWidthAt(view, this.depth) + o.margin;
    const hw1 = halfWidthAt(view, z1) + (o.exitMargin ?? o.margin);
    this.sx = -this.dir * hw0;
    this.sy = worldYAt(view, this.depth, rng.range(o.band[0], o.band[1]));
    this.sz = this.depth;
    const ex = this.dir * hw1;
    const endBand = o.bandEnd ?? o.band;
    const ey = worldYAt(view, z1, rng.range(endBand[0], endBand[1]));
    const len = Math.hypot(ex - this.sx, ey - this.sy, z1 - this.sz);
    this.dx = (ex - this.sx) / len;
    this.dy = (ey - this.sy) / len;
    this.dz = (z1 - this.sz) / len;
    this.duration = len / o.speed;
    this.exitX = Math.abs(ex);
    this.wobble = o.wobble;
    this.w1 = rng.range(0, Math.PI * 2);
    this.w2 = rng.range(0, Math.PI * 2);
  }

  posAt(t: number, out: Float32Array | number[]): void {
    const s = t * this.speed;
    const a = this.wobble;
    out[0] = this.sx + this.dx * s;
    out[1] = this.sy + this.dy * s + a * 0.5 * Math.sin(t * 0.21 + this.w1);
    out[2] = this.sz + this.dz * s + a * Math.sin(t * 0.13 + this.w2);
  }

  velAt(t: number, out: Float32Array | number[]): void {
    const e = 0.05;
    this.posAt(t, this.p0);
    this.posAt(t + e, this.p1);
    out[0] = (this.p1[0] - this.p0[0]) / e;
    out[1] = (this.p1[1] - this.p0[1]) / e;
    out[2] = (this.p1[2] - this.p0[2]) / e;
  }

  passed(x: number, slack = 0): boolean {
    return this.dir > 0 ? x > this.exitX + slack : x < -this.exitX - slack;
  }
}
