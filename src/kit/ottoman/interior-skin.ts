import type { Vec2, Vec3 } from '@contracts';
import { triangulate } from '../model/geometry2d.ts';

/** Pictures of the painted surfaces, in the order of the texture array; drawn by `interior-paint.ts`. */
export const LAYERS = ['plain', 'marble', 'vault', 'sector', 'frieze', 'tile', 'carpet', 'window', 'stained', 'stripes', 'seraph', 'veneer'] as const;
export type Layer = (typeof LAYERS)[number];

export interface Look {
  layer: Layer;
  tint?: string;
  /** v = 0 is the upper edge of a picture. Metres that one picture covers, across and up. Default 3. */
  size?: number | Vec2;
}

export interface PatchOptions extends Look {
  /** Picture coordinates; default: metres measured along the grid divided by `size`. */
  uv?: (u: number, v: number) => Vec2;
  /** A point the surface can be seen from. */
  from: Vec3 | ((p: Vec3) => Vec3);
  /** Share of daylight that arrives: 1 = in the open hall, 0.3 = under a gallery. */
  shade?: number;
  /** Shines by itself: up to 1 with the light of the sky, 2 = a burning lamp. */
  glow?: number;
}

/** A window that lets daylight and sunbeams in. */
export interface Opening { at: Vec3; right: Vec3; up: Vec3; inward: Vec3; w: number; h: number }
export interface LampSpot { at: Vec3; power: number }
/** Something nobody can walk through: round (`r`) or square, `h` metres high. */
export interface Solid { x: number; z: number; h: number; r?: number; w?: number; d?: number; ry?: number }

export interface SkinArrays {
  position: Float32Array; normal: Float32Array; uv: Float32Array; color: Float32Array;
  /** Layer, daylight, lamplight, own glow. */
  skin: Float32Array;
  index: Uint32Array;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** `p` + right * a + up * b + inward * c. */
export const along = (p: Vec3, r: Vec3, a: number, u: Vec3, b: number, n: Vec3 = u, c = 0): Vec3 => [p[0] + r[0] * a + u[0] * b + n[0] * c, p[1] + r[1] * a + u[1] * b + n[1] * c, p[2] + r[2] * a + u[2] * b + n[2] * c];

function rgb(hex = '#ffffff'): Vec3 {
  const n = parseInt(hex.slice(1), 16), lin = (k: number): number => { const c = ((n >> k) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return [lin(16), lin(8), lin(0)];
}

/**
 * The painted inside of a great hall: curved patches with their own pictures and with the light of windows and lamps written into
 * every corner. One mesh, one draw call, no real light needed. Pure numbers; `interior-show.ts` puts it on the screen.
 */
export class Skin {
  readonly openings: Opening[] = [];
  readonly solids: Solid[] = [];
  readonly #p: number[] = [];
  readonly #n: number[] = [];
  readonly #uv: number[] = [];
  readonly #c: number[] = [];
  readonly #s: number[] = [];
  readonly #i: number[] = [];

  get triangles(): number {
    return this.#i.length / 3;
  }

  /** Grid of nu x nv faces over a surface given by `at`, u and v from 0 to 1. */
  patch(nu: number, nv: number, at: (u: number, v: number) => Vec3, o: PatchOptions): this {
    const base = this.#p.length / 3, pts: Vec3[] = [], row = nu + 1, [sx, sy] = typeof o.size === 'object' ? o.size : [o.size ?? 3, o.size ?? 3];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(at(i / nu, j / nv));
    const get = (i: number, j: number): Vec3 => pts[Math.max(0, Math.min(nv, j)) * row + Math.max(0, Math.min(nu, i))]!;
    // Metres along the middle of the grid.
    const du: number[] = [0], dv: number[] = [0], mj = nv >> 1, mi = nu >> 1;
    for (let i = 1; i <= nu; i++) du.push(du[i - 1]! + Math.hypot(...sub(get(i, mj), get(i - 1, mj))));
    for (let j = 1; j <= nv; j++) dv.push(dv[j - 1]! + Math.hypot(...sub(get(mi, j), get(mi, j - 1))));
    // Which way the faces turn is decided by all corners together: single ones may be degenerate.
    let sign = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = get(i, j), from = typeof o.from === 'function' ? o.from(p) : o.from, to = sub(from, p);
      let n = cross(sub(get(i + 1, j), get(i - 1, j)), sub(get(i, j + 1), get(i, j - 1)));
      sign += dot(n, to) / (Math.hypot(...to) || 1);
      n = Math.hypot(...n) < 1e-7 ? unit(to) : unit(n);
      const s = dot(n, to) < 0 ? -1 : 1;
      const uv = o.uv ? o.uv(i / nu, j / nv) : [du[i]! / sx, -dv[j]! / sy];
      this.#vertex(p, [n[0] * s, n[1] * s, n[2] * s], uv as Vec2, o);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * row + i, b = a + 1, c = a + row, d = c + 1;
      if (sign > 0) this.#i.push(a, b, d, a, d, c); else this.#i.push(a, d, b, a, c, d);
    }
    return this;
  }

  /** Flat shape in x, z at height y with holes, seen from below (or from above); cut into pieces no longer than `step`, so that light can fall off. */
  slab(outline: readonly Vec2[], holes: ReadonlyArray<readonly Vec2[]>, y: number, o: Omit<PatchOptions, 'from'> & { up?: boolean; step?: number }): this {
    const pts: Vec2[] = [...outline, ...holes.flat()].map(([x, z]) => [x, z]), step = o.step ?? 3.2, [sx, sy] = typeof o.size === 'object' ? o.size : [o.size ?? 3, o.size ?? 3];
    let tris = triangulate(outline, holes);
    const mids = new Map<string, number>();
    const mid = (a: number, b: number): number => {
      const key = a < b ? `${a}/${b}` : `${b}/${a}`;
      let m = mids.get(key);
      if (m === undefined) { m = pts.length; pts.push([(pts[a]![0] + pts[b]![0]) / 2, (pts[a]![1] + pts[b]![1]) / 2]); mids.set(key, m); }
      return m;
    };
    const len = (a: number, b: number): number => Math.hypot(pts[a]![0] - pts[b]![0], pts[a]![1] - pts[b]![1]);
    for (let round = 0, more = true; more && round < 16; round++) {
      more = false;
      const next: number[] = [];
      for (let k = 0; k < tris.length; k += 3) {
        let [a, b, c] = [tris[k]!, tris[k + 1]!, tris[k + 2]!];
        const ab = len(a, b), bc = len(b, c), ca = len(c, a), l = Math.max(ab, bc, ca);
        if (l <= step) { next.push(a, b, c); continue; }
        if (l === bc) [a, b, c] = [b, c, a]; else if (l === ca) [a, b, c] = [c, a, b];
        const m = mid(a, b);
        next.push(a, m, c, m, b, c);
        more = true;
      }
      tris = next;
    }
    const base = this.#p.length / 3, n: Vec3 = [0, o.up ? 1 : -1, 0];
    for (const [x, z] of pts) this.#vertex([x, y, z], n, [x / sx, z / sy], { ...o, from: n });
    // Counter-clockwise in x, z is clockwise from above.
    for (let k = 0; k < tris.length; k += 3) { const [a, b, c] = [tris[k]! + base, tris[k + 1]! + base, tris[k + 2]! + base]; if (o.up) this.#i.push(a, c, b); else this.#i.push(a, b, c); }
    return this;
  }

  /** Arched window on a wall: `at` = middle of the sill, with a painted frame. `beam` lets the sun in. */
  window(at: Vec3, right: Vec3, up: Vec3, w: number, h: number, o: { layer?: Layer; glow?: number; frame?: Look; beam?: boolean; round?: boolean } = {}): this {
    const n = unit(cross(right, up)), r = w / 2, q = o.round ? h / 2 : 0;
    const arch = (k: number) => (u: number, v: number, out: number): Vec3 => {
      const x = (u * 2 - 1) * (r + k), top = o.round ? Math.sqrt(Math.max(0, (r + k) ** 2 - x * x)) : h - r + Math.sqrt(Math.max(0, (r + k) ** 2 - x * x)), low = o.round ? q - top : -k;
      return along(at, right, x, up, o.round ? low + v * 2 * top : low + v * (top + k), n, out);
    };
    const f = Math.min(0.42, w * 0.2), outer = arch(f), inner = arch(0), from = along(at, right, 0, up, 0, n, 5);
    this.patch(6, 1, (u, v) => outer(u, v, 0.05), { layer: 'plain', tint: '#d9cba8', ...o.frame, from });
    this.patch(6, 2, (u, v) => inner(u, v, 0.09), { layer: o.layer ?? 'window', from, glow: o.glow ?? 1, uv: (u, v) => { const p = inner(u, v, 0), d = sub(p, at); return [dot(d, right) / w + 0.5, 1 - dot(d, up) / h]; } });
    this.openings.push({ at: along(at, right, 0, up, h / 2, n, 0.1), right, up, inward: n, w: o.beam ? w : 0, h });
    return this;
  }

  /** Little glass with a flame in it. */
  flame(at: Vec3, r: number): this {
    return this.patch(5, 3, (u, v) => { const q = r * Math.sin(v * Math.PI), a = u * Math.PI * 2; return [at[0] + q * Math.sin(a), at[1] - r * 1.3 * Math.cos(v * Math.PI), at[2] + q * Math.cos(a)]; }, { layer: 'plain', glow: 2, from: (p) => [at[0] + (p[0] - at[0]) * 9, at[1] + (p[1] - at[1]) * 9, at[2] + (p[2] - at[2]) * 9] });
  }

  /** Flat shapes, for letters: `place` takes the units of the letters into the hall. */
  letters(text: string, place: (x: number, y: number) => Vec3, from: Vec3, tint: string, layer: Layer = 'plain'): this {
    for (const shape of text.split('|')) {
      const rings = shape.split('/').map((r) => r.split(' ').map((p) => p.split(',').map(Number) as unknown as Vec2)), all = rings.flat(), base = this.#p.length / 3;
      const pts = all.map(([x, y]) => place(x, y)), tris = triangulate(rings[0]!, rings.slice(1));
      const area: [number, number, number] = [0, 0, 0], a = pts[0]!;
      for (let k = 0; k < tris.length; k += 3) { const q = pts[tris[k]!]!, c = cross(sub(pts[tris[k + 1]!]!, q), sub(pts[tris[k + 2]!]!, q)); area[0] += c[0]; area[1] += c[1]; area[2] += c[2]; }
      const n0 = unit(area), s = dot(n0, sub(from, a)) < 0 ? -1 : 1, n: Vec3 = [n0[0] * s, n0[1] * s, n0[2] * s];
      for (const p of pts) this.#vertex(p, n, [p[0] / 2, p[1] / 2], { layer, tint, from });
      for (let k = 0; k < tris.length; k += 3) { const t = [tris[k]! + base, tris[k + 1]! + base, tris[k + 2]! + base] as const; if (s > 0) this.#i.push(...t); else this.#i.push(t[0], t[2], t[1]); }
    }
    return this;
  }

  /** Light of all windows and lamps on every corner. */
  finish(lamps: readonly LampSpot[], open = 1): SkinArrays {
    const near = new Map<string, { at: [number, number, number]; n: [number, number, number]; area: number }>();
    for (const o of this.openings) {
      const key = [...o.at.map((v) => Math.round(v / 9)), ...o.inward.map((v) => Math.round(v))].join(), a = o.h * (o.w || 1), c = near.get(key);
      if (!c) { near.set(key, { at: [...o.at], n: [...o.inward], area: a }); continue; }
      const k = a / (a + c.area);
      for (const i of [0, 1, 2] as const) { c.at[i] += (o.at[i] - c.at[i]) * k; c.n[i] += (o.inward[i] - c.n[i]) * k; }
      c.area += a;
    }
    const sky = [...near.values()], P = this.#p, N = this.#n, S = this.#s;
    for (let v = 0, k = 0; v < P.length; v += 3, k += 4) {
      const x = P[v]!, y = P[v + 1]!, z = P[v + 2]!, nx = N[v]!, ny = N[v + 1]!, nz = N[v + 2]!, shade = S[k + 1]!;
      let day = 0.03 + 0.03 * (1 - ny), lamp = 0.012;
      for (const w of sky) {
        const dx = w.at[0] - x, dy = w.at[1] - y, dz = w.at[2] - z, d2 = dx * dx + dy * dy + dz * dz + 9, d = Math.sqrt(d2), out = -(w.n[0] * dx + w.n[1] * dy + w.n[2] * dz) / d;
        if (out > 0) day += (w.area * out * Math.max(0.04, (nx * dx + ny * dy + nz * dz) / d)) / d2;
      }
      for (const l of lamps) {
        const dx = l.at[0] - x, dy = l.at[1] - y, dz = l.at[2] - z, d2 = dx * dx + dy * dy + dz * dz + 7, d = Math.sqrt(d2);
        lamp += (l.power * (0.25 + 0.75 * Math.max(0, (nx * dx + ny * dy + nz * dz) / d))) / d2;
      }
      S[k + 1] = Math.min(1.6, day * shade * open);
      S[k + 2] = Math.min(1.7, lamp);
    }
    return { position: new Float32Array(P), normal: new Float32Array(N), uv: new Float32Array(this.#uv), color: new Float32Array(this.#c), skin: new Float32Array(S), index: new Uint32Array(this.#i) };
  }

  #vertex(p: Vec3, n: Vec3, uv: Vec2, o: PatchOptions): void {
    this.#p.push(...p);
    this.#n.push(...n);
    this.#uv.push(uv[0], uv[1]);
    this.#c.push(...rgb(o.tint));
    this.#s.push(LAYERS.indexOf(o.layer), o.shade ?? 1, 0, o.glow ?? 0);
  }
}
