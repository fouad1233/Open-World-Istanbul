import type { Lod, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { profile, smoothCurve, stationAt, type ProfileCorner, type Station } from './profile.ts';

/** Shape of a cab end. */
export interface NoseSpec {
  /** Length of the part that is not straight any more. */
  depth: number;
  /** Seen from above: 2 = ellipse, 4 = flat face with round corners, 8 = nearly a box. Default 4. */
  power?: number;
  /** How far the middle of the face lies behind the foremost point: `[height, metres]` with rising heights. */
  rake?: readonly Vec2[];
}

export interface ShellSpec {
  length: number;
  /** Right half of the cross-section, sill to ridge. */
  profile: readonly ProfileCorner[];
  front?: NoseSpec;
  rear?: NoseSpec;
  /** Metres that the skin moves back per metre of height. Minus the slope of a funicular keeps the posts upright while the front climbs. */
  lean?: number;
}

/** 1 = right side (+x), -1 = left. */
export type Side = 1 | -1;

interface End {
  /** z where the straight part ends. */
  start: number;
  tip: number;
  power: number;
  /** Direction from the straight part to the tip along z. */
  dir: 1 | -1;
  rake: (y: number) => readonly [number, number];
  /** Reference plan curve at full width, from the side to the middle: length along it and angle. */
  table: Array<{ s: number; angle: number; x: number }>;
  length: number;
}

/**
 * The skin of a rail car as one sheet per side, wrapped around the cab ends. A point is given by `u` and the height `y`:
 * on the straight part `u` is simply z, beyond it `u` goes on along the curve to the middle of the face (`atX` finds it).
 */
export class RailShell {
  readonly length: number;
  readonly half: number;
  readonly sill: number;
  readonly top: number;
  readonly stations: readonly Station[];
  readonly lod: Lod;
  readonly lean: number;
  readonly #front: End | null;
  readonly #rear: End | null;

  constructor(spec: ShellSpec, lod: Lod = 0) {
    this.length = spec.length;
    this.lod = lod;
    this.lean = spec.lean ?? 0;
    this.stations = profile(spec.profile, lod);
    this.half = Math.max(...this.stations.map((s) => s.x));
    this.sill = this.stations[0]!.y;
    this.top = this.stations[this.stations.length - 1]!.y;
    this.#front = spec.front ? this.#end(spec.front, -1) : null;
    this.#rear = spec.rear ? this.#end(spec.rear, 1) : null;
  }

  /** Smallest and largest `u`: the middle of the faces, or the flat ends. */
  get range(): readonly [number, number] {
    return [this.#front ? this.#front.start - this.#front.length : -this.length / 2, this.#rear ? this.#rear.start + this.#rear.length : this.length / 2];
  }

  /** z where the straight part begins and ends. */
  get straight(): readonly [number, number] {
    return [this.#front?.start ?? -this.length / 2, this.#rear?.start ?? this.length / 2];
  }

  hasNose(end: 'front' | 'rear'): boolean {
    return (end === 'front' ? this.#front : this.#rear) !== null;
  }

  /** `u` of the point `x` metres beside the middle of a face, measured at the widest height. */
  atX(x: number, end: 'front' | 'rear' = 'front'): number {
    const e = end === 'front' ? this.#front : this.#rear;
    if (!e) return end === 'front' ? -this.length / 2 : this.length / 2;
    const i = Math.max(1, e.table.findIndex((t) => t.x <= x)), a = e.table[i - 1]!, b = e.table[i]!, t = Math.min(1, Math.max(0, (a.x - x) / (a.x - b.x || 1)));
    return e.start + e.dir * (a.s + (b.s - a.s) * t);
  }

  /** Places along `u` that a smooth nose needs, both ends included. */
  bends(): number[] {
    const n = [12, 4, 2][this.lod]!;
    return [this.#front, this.#rear].flatMap((e) => (e ? Array.from({ length: n + 1 }, (_, i) => e.start + e.dir * lookup(e, ((Math.PI / 2) * i) / n)) : []));
  }

  station(y: number): Station {
    return stationAt(this.stations, y);
  }

  /** Point and outward normal; `inset` metres behind the skin. */
  point(u: number, at: number | Station, side: Side = 1, inset = 0): { p: Vec3; n: Vec3 } {
    const s = typeof at === 'number' ? stationAt(this.stations, at) : at;
    const e = this.#front && u < this.#front.start ? this.#front : this.#rear && u > this.#rear.start ? this.#rear : null;
    let p: Vec3 = [s.x, s.y, u], n: Vec3 = [s.nx, s.ny, 0];
    if (e) {
      const angle = angleAt(e, Math.abs(u - e.start)), k = 2 / e.power, X = Math.sin(angle) ** k, Z = Math.max(0, Math.cos(angle)) ** k;
      const [rake, slope] = e.rake(s.y), depth = Math.abs(e.tip - e.start) - rake;
      p = [s.x * X, s.y, e.start + e.dir * depth * Z];
      const nx = Math.max(1e-3, s.nx), w = Math.max(1e-3, s.x), q = e.power;
      n = [nx * X ** (q - 1), s.ny * X ** q + (nx * w * Z ** q * slope) / depth, (e.dir * nx * w * Z ** (q - 1)) / depth];
      const l = Math.hypot(...n);
      n = l < 1e-9 ? [0, 1, 0] : [n[0] / l, n[1] / l, n[2] / l];
    }
    return { p: [(p[0] - n[0] * inset) * side, p[1] - n[1] * inset, p[2] - n[2] * inset + p[1] * this.lean], n: [n[0] * side, n[1], n[2]] };
  }

  /** Runs `fn` in a frame that lies on the skin and looks outwards along -Z. */
  on<B extends ModelBuilderApi>(b: B, u: number, y: number, side: Side, fn: (b: B) => void, lift = 0): void {
    const { p, n } = this.point(u, y, side, -lift);
    b.at({ x: p[0], y: p[1], z: p[2], ry: Math.atan2(-n[0], -n[2]) }, (m) => m.at({ rx: Math.asin(Math.max(-1, Math.min(1, n[1]))) }, fn));
  }

  /** Outline of the car at a height, seen from above, for floors and ceilings. `from`, `to` cut it straight across. */
  plan(y: number, inset = 0, from = this.range[0], to = this.range[1]): Vec2[] {
    const s = this.station(y), us = [from, ...this.bends().filter((u) => u > from + 1e-4 && u < to - 1e-4).sort((a, b) => a - b), to];
    const right = us.map((u) => this.point(u, { ...s, ny: 0, nx: 1 }, 1, inset).p).map((p): Vec2 => [Math.max(0, p[0]), p[2]]);
    const left = right.filter((p) => p[0] > 1e-3).map((p): Vec2 => [-p[0], p[1]]).reverse();
    return [...right, ...left];
  }

  #end(spec: NoseSpec, dir: 1 | -1): End {
    const tip = (dir * this.length) / 2, start = tip - dir * spec.depth, power = spec.power ?? 4, table: End['table'] = [];
    let s = 0, before: Vec2 | null = null;
    for (let i = 0; i <= 96; i++) {
      const angle = (Math.PI / 2) * (1 - i / 96), x = this.half * Math.sin(angle) ** (2 / power), z = spec.depth * Math.max(0, Math.cos(angle)) ** (2 / power);
      if (before) s += Math.hypot(x - before[0], z - before[1]);
      table.push({ s, angle, x });
      before = [x, z];
    }
    return { start, tip, power, dir, table, length: s, rake: smoothCurve(spec.rake ?? [[0, 0]]) };
  }
}

function angleAt(e: End, s: number): number {
  const t = e.table;
  let lo = 0, hi = t.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t[mid]!.s <= s) lo = mid;
    else hi = mid;
  }
  const a = t[lo]!, b = t[hi]!, k = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)));
  return a.angle + (b.angle - a.angle) * k;
}

/** Length along the curve at an angle counted from the side. */
function lookup(e: End, turned: number): number {
  const i = (turned / (Math.PI / 2)) * (e.table.length - 1), lo = Math.floor(i), a = e.table[lo]!, b = e.table[Math.min(e.table.length - 1, lo + 1)]!;
  return a.s + (b.s - a.s) * (i - lo);
}
