import type { Lod, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { grow } from './plans.ts';

/** Edges that meet at less than this angle are one round face. */
const SMOOTH = Math.cos((25 * Math.PI) / 180);

/** One side of a building: a flat edge or a run of edges that bend softly. */
export interface Face {
  /** Corners of the plan along the face, first and last included. */
  corners: number[];
  /** Metres from the start to each corner. */
  reach: number[];
  length: number;
  /** Runs all the way round. */
  closed: boolean;
  /** Direction it looks to in the middle; 0 = front (-Z), PI / 2 = -X, like `rotation.y`. */
  heading: number;
}

/** Splits a plan into its faces. */
export function facesOf(plan: readonly Vec2[]): Face[] {
  const n = plan.length;
  const dir = plan.map((p, i) => {
    const q = plan[(i + 1) % n]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l] as const;
  });
  const sharp = dir.map((d, i) => {
    const before = dir[(i + n - 1) % n]!;
    return d[0] * before[0] + d[1] * before[1] < SMOOTH;
  });
  const start = Math.max(0, sharp.indexOf(true)), closed = !sharp.includes(true);
  const faces: Face[] = [];
  for (let k = 0; k < n;) {
    const corners = [(start + k) % n], reach = [0];
    do {
      const i = (start + k++) % n;
      corners.push((i + 1) % n);
      reach.push(reach[reach.length - 1]! + dir[i]![2]);
    } while (k < n && !sharp[(start + k) % n]);
    const mid = dir[(start + k - Math.ceil((corners.length - 1) / 2) + n) % n]!;
    faces.push({ corners, reach, length: reach[reach.length - 1]!, closed, heading: Math.atan2(mid[1], -mid[0]) });
  }
  return faces;
}

/**
 * The outer surface of one part of a tower: an outline that may change with the height. Points are asked for by face,
 * metres along the face, height and distance in front of the glass; corners stay mitred.
 */
export class Shell {
  readonly plan: readonly Vec2[];
  readonly faces: readonly Face[];
  /** Vertical lines are straight from bottom to top. */
  readonly straight: boolean;
  readonly #outline: (y: number) => readonly Vec2[];
  readonly #rings = new Map<string, readonly Vec2[]>();

  constructor(outline: (y: number) => readonly Vec2[], y: number, straight = true) {
    this.#outline = outline;
    this.plan = outline(y);
    this.faces = facesOf(this.plan);
    this.straight = straight;
  }

  ring(y: number, out = 0): readonly Vec2[] {
    const key = `${y.toFixed(3)}|${out}`;
    let r = this.#rings.get(key);
    if (!r) this.#rings.set(key, (r = grow(this.#outline(y), out)));
    return r;
  }

  point(f: Face, s: number, y: number, out = 0): Vec3 {
    const ring = this.ring(y, out), { reach, corners } = f;
    let k = 0;
    while (k < reach.length - 2 && s > reach[k + 1]!) k++;
    const t = (s - reach[k]!) / (reach[k + 1]! - reach[k]!), a = ring[corners[k]!]!, b = ring[corners[k + 1]!]!;
    return [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
  }

  /** Outwards; bends with a round face and leans with an inclined one. */
  normal(f: Face, s: number, y: number): Vec3 {
    const e = Math.min(0.4, f.length * 0.1), m = f.reach.length === 2 ? f.length / 2 : s;
    const turn = f.closed ? f.length : 0;
    const back = f.reach.length === 2 ? m - e : Math.max(turn ? -Infinity : 0, m - this.#spread(f)), on = f.reach.length === 2 ? m + e : Math.min(turn ? Infinity : f.length, m + this.#spread(f));
    const wrap = (q: number): number => (turn ? (q + turn) % turn : q);
    const a = this.point(f, wrap(back), y), b = this.point(f, wrap(on), y), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l;
    const p = this.point(f, m, y), q = this.point(f, m, y + 1), lean = (q[0] - p[0]) * nx + (q[2] - p[2]) * nz, k = Math.hypot(1, lean);
    return [nx / k, -lean / k, nz / k];
  }

  #spread(f: Face): number {
    return f.length / (f.reach.length - 1) / 2;
  }
}

/** Many four-sided pieces with their own texture coordinates, handed to the builder in one go. */
export class Sheet {
  readonly #p: number[] = [];
  readonly #n: number[] = [];
  readonly #uv: number[] = [];
  readonly #i: number[] = [];

  /** Bottom left, bottom right, top right, top left as seen from outside; `uv` = left, bottom, right, top. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, uv: readonly [number, number, number, number], na: Vec3, nb: Vec3 = na): void {
    const o = this.#p.length / 3;
    this.#p.push(...a, ...b, ...c, ...d);
    this.#n.push(...na, ...nb, ...nb, ...na);
    this.#uv.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.#i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }

  draw(b: ModelBuilderApi): void {
    if (this.#i.length) b.mesh(this.#p, this.#i, { normals: this.#n, uvs: this.#uv });
    this.#p.length = this.#n.length = this.#uv.length = this.#i.length = 0;
  }
}

/** Piece of a shell between two places and two heights, `out` metres in front of the glass. Round faces are followed. */
export function patch(sheet: Sheet, shell: Shell, f: Face, s0: number, s1: number, y0: number, y1: number, out: number, uv: readonly [number, number, number, number]): void {
  const stops = [s0, ...f.reach.filter((r) => r > s0 + 0.01 && r < s1 - 0.01), s1];
  for (let i = 0; i + 1 < stops.length; i++) {
    const [p, q] = [stops[i]!, stops[i + 1]!], at = (s: number): number => uv[0] + ((uv[2] - uv[0]) * (s - s0)) / (s1 - s0);
    sheet.quad(shell.point(f, p, y0, out), shell.point(f, q, y0, out), shell.point(f, q, y1, out), shell.point(f, p, y1, out),
      [at(p), uv[1], at(q), uv[3]], shell.normal(f, p, y0), shell.normal(f, q, y0));
  }
}

/** Whole face as separate windows of about `w` metres, so each of them can be lit or dark at night. */
export function windows(sheet: Sheet, shell: Shell, f: Face, w: number, y0: number, y1: number, out = 0): void {
  const n = Math.max(1, Math.round(f.length / w));
  for (let i = 0; i < n; i++) patch(sheet, shell, f, (i / n) * f.length, ((i + 1) / n) * f.length, y0, y1, out, [0, 0, f.length / n, y1 - y0]);
}

/** Belt around a shell: front, top and underside of a slab edge. `from`..`to` in metres limits it to a part of the face, `thin` draws the front only. */
export function belt(sheet: Sheet, shell: Shell, f: Face, y: number, h: number, d: number, opts: { from?: number; to?: number; inner?: number; thin?: boolean } = {}): void {
  const { from = 0, to = f.length, inner = 0, thin = false } = opts;
  patch(sheet, shell, f, from, to, y, y + h, d, [from, y, to, y + h]);
  if (thin) return;
  const stops = [from, ...f.reach.filter((r) => r > from + 0.01 && r < to - 0.01), to];
  for (let i = 0; i + 1 < stops.length; i++) {
    const [p, q] = [stops[i]!, stops[i + 1]!];
    const c = (s: number, up: number, out: number): Vec3 => shell.point(f, s, y + up, out);
    sheet.quad(c(p, h, d), c(q, h, d), c(q, h, inner), c(p, h, inner), [p, 0, q, d - inner], [0, 1, 0]);
    sheet.quad(c(p, 0, inner), c(q, 0, inner), c(q, 0, d), c(p, 0, d), [p, 0, q, d - inner], [0, -1, 0]);
  }
  for (const [s, side] of [[from, -1], [to, 1]] as const) {
    if (f.closed || (side < 0 ? from <= 0 : to >= f.length)) continue;
    const n = shell.normal(f, s, y), across: Vec3 = [-n[2] * -side, 0, n[0] * -side];
    const [a, b] = side < 0 ? [inner, d] : [d, inner];
    sheet.quad(shell.point(f, s, y, a), shell.point(f, s, y, b), shell.point(f, s, y + h, b), shell.point(f, s, y + h, a), [0, y, d - inner, y + h], across);
  }
}

/** Upright strip of width `w` that stands `d` metres out from `base`: mullion, fin or pier. */
export function upright(sheet: Sheet, shell: Shell, f: Face, s: number, w: number, y0: number, y1: number, d: number, base = 0): void {
  const [s0, s1] = f.closed ? [s - w / 2, s + w / 2] : [Math.max(0, s - w / 2), Math.min(f.length, s + w / 2)];
  const wrap = (q: number): number => (f.closed ? (q + f.length) % f.length : q);
  const at = (q: number, y: number, out: number): Vec3 => shell.point(f, wrap(q), y, out);
  const n = shell.normal(f, s, y0), right: Vec3 = [n[2], 0, -n[0]], left: Vec3 = [-n[2], 0, n[0]];
  sheet.quad(at(s0, y0, d), at(s1, y0, d), at(s1, y1, d), at(s0, y1, d), [0, y0, w, y1], n);
  if (s0 > 0 || f.closed) sheet.quad(at(s0, y0, base), at(s0, y0, d), at(s0, y1, d), at(s0, y1, base), [0, y0, d - base, y1], left);
  if (s1 < f.length || f.closed) sheet.quad(at(s1, y0, d), at(s1, y0, base), at(s1, y1, base), at(s1, y1, d), [0, y0, d - base, y1], right);
}

/** Back of a wall that rises above a roof, `out` metres in front of the glass (negative = behind it), looking inwards. */
export function rear(sheet: Sheet, shell: Shell, f: Face, y: number, top: (p: Vec3) => number, out: number): void {
  for (let i = 0; i + 1 < f.reach.length; i++) {
    const [a, c] = [shell.point(f, f.reach[i]!, y, out), shell.point(f, f.reach[i + 1]!, y, out)], n = shell.normal(f, f.reach[i]!, y);
    sheet.quad(c, a, [a[0], top(a), a[2]], [c[0], top(c), c[2]], [0, 0, f.reach[i + 1]! - f.reach[i]!, top(a) - y], [-n[0], 0, -n[2]]);
  }
}

/** Which corners of a plan to keep at a lower level of detail: round faces lose every second one, or all but every fourth. */
export function thinned(plan: readonly Vec2[], lod: Lod): number[] {
  if (lod === 0) return plan.map((_, i) => i);
  const step = lod === 1 ? 2 : 4;
  return facesOf(plan).flatMap((f) => f.corners.slice(0, -1).filter((_, k) => k % step === 0)).sort((a, c) => a - c);
}
