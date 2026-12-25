import type { Vec2, Vec3 } from '@contracts';
import { along, type Look, type Skin } from './interior-skin.ts';

const PI = Math.PI, { cos, sin, sqrt, max, min } = Math, RAD = PI / 180;
const UP: Vec3 = [0, 1, 0];

/** Niche in the wall of a half dome. `at` = degrees from the axis of the half dome. */
export interface Exedra { at: number; r: number; /** Metres from the middle of the half dome; default its radius. */ reach?: number; end: 'conch' | 'flat'; windows?: number; stained?: boolean }

/** 0 = +Z (towards Mecca), then +X, −Z, −X. */
export type Side = 0 | 1 | 2 | 3;
export interface HalfDome { side: Side; exedrae: readonly Exedra[]; windows: number }
export interface Tympanum { side: Side; rows: ReadonlyArray<{ y: number; n: number; pitch: number; w: number; h: number; round?: boolean }>; stained?: boolean }

export interface CoverSpec {
  /** Half span of the four great arches = radius of the dome. */
  s: number;
  /** Depth of the great arches. */
  t: number;
  /** Where the great arches begin, and the crown of the dome. */
  spring: number;
  crown: number;
  drum: { windows: number; w: number; h: number; sectors: number; ribs?: number };
  halfDomes: readonly HalfDome[];
  tympana: readonly Tympanum[];
  /** Height of everything beside dome and half domes. */
  ceiling: number;
  /** Outer walls: west, north, east, south edge in x and z. */
  walls: { x: number; z0: number; z1: number };
  /** Small domes in the ceiling. */
  domes?: ReadonlyArray<{ x: number; z: number; r: number; windows?: number }>;
  looks: { dome: Look; half: Look; pendentive: Look; arch: Look; wall: Look; ceiling: Look; stripes: Look; frame: Look };
}

/** Frame of one side: a = to the left when looking out of the hall, o = outwards. */
export const sidePoint = (side: Side, a: number, y: number, o: number): Vec3 => side === 0 ? [a, y, o] : side === 1 ? [o, y, -a] : side === 2 ? [-a, y, -o] : [-o, y, a];

/** From the axis of a niche back to the frame of its side. */
const turned = (c: CoverSpec, e: Exedra) => (lat: number, out: number): Vec2 => { const w = e.at * RAD; return [lat * cos(w) + out * sin(w), c.s + c.t + out * cos(w) - lat * sin(w)]; };
export const halfRadius = (c: CoverSpec): number => c.s - 0.45;

/** Edge of the high part of the hall seen from above, counter-clockwise from the first corner. */
export function plan(c: CoverSpec): Vec2[] {
  const out: Vec2[] = [], R = halfRadius(c), { s, t } = c;
  for (const side of [0, 1, 2, 3] as const) {
    const push = (a: number, o: number): void => { const p = sidePoint(side, a, 0, o); out.push([p[0], p[2]]); };
    push(-s, s);
    push(-s, s + t);
    const half = c.halfDomes.find((h) => h.side === side);
    if (half) {
      let w = -90;
      const arcTo = (to: number): void => { const n = max(1, Math.ceil((to - w) / 6)); for (let i = 0; i <= n; i++) { const q = (w + ((to - w) * i) / n) * RAD; push(R * sin(q), s + t + R * cos(q)); } w = to; };
      for (const e of [...half.exedrae].sort((p, q) => p.at - q.at)) {
        const open = Math.asin(e.r / R) / RAD, D = e.reach ?? R, go = turned(c, e);
        arcTo(e.at - open);
        const pts: Vec2[] = e.end === 'flat' ? [[-e.r, D], [e.r, D]] : Array.from({ length: 13 }, (_, i) => { const q = -PI / 2 + (i / 12) * PI; return [e.r * sin(q), D + e.r * cos(q)]; });
        for (const [lat, o] of pts) push(...go(lat, o));
        w = e.at + open;
      }
      arcTo(90);
    }
    push(s, s + t);
  }
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]!; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02; });
}

function dome(k: Skin, c: CoverSpec): number {
  const { s, drum: d, looks } = c, y0 = c.spring + s, y1 = y0 + d.h + 1.1, rise = c.crown - y1, from: Vec3 = [0, y0, 0];
  const ring = (r: number, y: number) => (u: number): Vec3 => [r * sin(u * 2 * PI), y, r * cos(u * 2 * PI)];
  // Gallery at the foot of the dome.
  const shelf: Vec2[] = [[s, y0 - 0.9], [s - 0.15, y0 - 0.5], [s - 0.55, y0 - 0.1], [s - 0.55, y0 + 0.12], [s, y0 + 0.15]];
  k.patch(72, 4, (u, v) => { const [r, y] = shelf[Math.round(v * 4)]!; return ring(r, y)(u); }, { layer: 'frieze', size: [1.8, 1.8], from, uv: (u, v) => [u * 60, v] });
  k.patch(72, 2, (u, v) => ring(s, y0 + v * (y1 - y0))(u), { ...looks.wall, from });
  for (let i = 0; i < d.windows; i++) {
    const a = (i / d.windows) * 2 * PI, right: Vec3 = [-cos(a), 0, sin(a)];
    k.window([s * sin(a), y0 + 0.45, s * cos(a)], right, UP, d.w, d.h, { beam: i % 4 === 0, frame: looks.frame, glow: 1.15 });
  }
  const nu = max(72, (d.ribs ?? 0) * 4), rib = (u: number, v: number): number => d.ribs ? 0.012 * max(0, cos(u * d.ribs * 2 * PI)) * (1 - v * 0.6) : 0;
  k.patch(nu, 14, (u, v) => { const q = (v * PI) / 2, r = s * cos(q) * (1 - rib(u, v)); return [r * sin(u * 2 * PI), y1 + rise * sin(q) * (1 - rib(u, v) * 0.5), r * cos(u * 2 * PI)]; }, { ...looks.dome, from, uv: (u, v) => [u * d.sectors, 1 - v] });
  return y1;
}

/** Height of the dome above a point, for things that hang under it. */
export function domeAt(c: CoverSpec, r: number): number {
  const y1 = c.spring + c.s + c.drum.h + 1.1;
  return y1 + (c.crown - y1) * sqrt(max(0, 1 - (r / c.s) ** 2));
}

function pendentives(k: Skin, c: CoverSpec): void {
  const { s, spring } = c;
  for (let q = 0; q < 4; q++) k.patch(16, 8, (u, v) => {
    const a = min(u, 0.9999) * (PI / 2), far = min(s / max(1e-6, cos(a)), s / max(1e-6, sin(a))), r = s + (far - s) * v, w = a + (q * PI) / 2;
    return [r * sin(w), spring + sqrt(max(0, 2 * s * s - r * r)), r * cos(w)];
  }, { ...c.looks.pendentive, from: [0, spring, 0] });
}

function greatArch(k: Skin, c: CoverSpec, side: Side): void {
  const { s, t, spring, ceiling: y0 } = c, from: Vec3 = [0, spring, 0], P = (a: number, y: number, o: number): Vec3 => sidePoint(side, a, y, o);
  k.patch(36, 2, (u, v) => P(s * cos(u * PI), spring + s * sin(u * PI), s + v * t), { ...c.looks.arch, from: P(0, spring, s + t / 2) });
  for (const e of [-1, 1]) k.patch(2, 3, (u, v) => P(e * s, y0 + v * (spring - y0), s + u * t), { ...c.looks.wall, from });
}

function halfDome(k: Skin, c: CoverSpec, h: HalfDome): void {
  const { s, t, spring, ceiling: y0, looks } = c, R = halfRadius(c), P = (a: number, y: number, o: number): Vec3 => sidePoint(h.side, a, y, o), eye = P(0, spring - 4, s);
  k.patch(36, 1, (u, v) => { const r = R + v * (s - R); return P(r * cos(u * PI), spring + r * sin(u * PI), s + t); }, { ...looks.stripes, from: eye, uv: (u, v) => [u * s * 1.1, v] });
  // The step between arch and half dome goes on below the arch.
  for (const e of [-1, 1]) k.patch(1, 2, (u, v) => P(e * (R + u * (s - R)), y0 + v * (spring - y0), s + t), { ...looks.wall, from: eye });
  k.patch(36, 12, (u, v) => { const w = (u - 0.5) * PI, q = (v * PI) / 2; return P(R * cos(q) * sin(w), spring + R * sin(q), s + t + R * cos(q) * cos(w)); }, { ...looks.half, from: eye, uv: (u, v) => [u * (c.drum.sectors / 2), 1 - v] });
  const el = 4 * RAD;
  for (let i = 0; i < h.windows; i++) {
    const w = (-90 + ((i + 0.5) / h.windows) * 180) * RAD, r = R * cos(el) - 0.05, right = P(-cos(w), 0, sin(w)), tilt = 13 * RAD;
    k.window(P(r * sin(w), spring + R * sin(el), s + t + r * cos(w)), right, P(-sin(tilt) * sin(w), cos(tilt), -sin(tilt) * cos(w)), min(1.7, (R * PI) / h.windows * 0.5), 2.5, { beam: i % 2 === 0, frame: looks.frame });
  }
  k.patch(36, 1, (u, v) => { const w = (u - 0.5) * PI, r = R - 0.3 * sin(v * PI); return P(r * sin(w), spring - 0.35 + v * 0.7, s + t + r * cos(w)); }, { layer: 'frieze', from: eye, uv: (u, v) => [u * 22, v] });
  // Wall between the half dome and the ceiling, open where the niches are.
  const open = (a: number): number => { for (const e of h.exedrae) { const l = R * sin(a - e.at * RAD); if (Math.abs(a - e.at * RAD) < PI / 2 && Math.abs(l) < e.r) return y0 + sqrt(e.r * e.r - l * l); } return y0; };
  k.patch(120, 2, (u, v) => { const w = (u - 0.5) * PI, y = open(w); return P(R * sin(w), y + v * (spring - y), s + t + R * cos(w)); }, { ...looks.wall, from: eye });
  for (const e of h.exedrae) exedra(k, c, h.side, e, P, R);
}

function exedra(k: Skin, c: CoverSpec, side: Side, e: Exedra, P: (a: number, y: number, o: number) => Vec3, R: number): void {
  const y0 = c.ceiling, { r } = e, D = e.reach ?? R, go = turned(c, e), G = (lat: number, y: number, out: number): Vec3 => { const [a, o] = go(lat, out); return P(a, y, o); };
  const from = G(0, y0 + 0.5, D - r), { looks } = c;
  k.patch(22, 1, (u, v) => { const q = u * PI, w = r + v * 0.75, l = w * cos(q); return G(l, y0 + w * sin(q), sqrt(max(0, R * R - l * l)) - 0.06); }, { ...looks.stripes, from: G(0, y0, 0), uv: (u, v) => [(u * PI * r) / 1.1, v] });
  k.patch(22, 1, (u, v) => { const q = u * PI, l = r * cos(q), a = sqrt(max(0, R * R - l * l)); return G(l, y0 + r * sin(q), a + v * (D - a)); }, { ...looks.arch, from });
  const n = e.windows ?? 0;
  if (e.end === 'flat') {
    k.patch(14, 5, (u, v) => { const l = (u * 2 - 1) * r; return G(l, y0 + v * sqrt(max(0, r * r - l * l)), D); }, { ...looks.wall, from });
    const p0 = G(0, 0, 0), p1 = G(-1, 0, 0), right: Vec3 = [p1[0] - p0[0], 0, p1[2] - p0[2]];
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * ((r * 1.5) / n), hh = sqrt(max(0, r * r - (Math.abs(x) + 0.5) ** 2)) - 1.3; k.window(G(x, y0 + 0.5, D - 0.02), right, UP, min(1.5, (r / n) * 0.95), max(1.4, hh), { layer: e.stained ? 'stained' : 'window', beam: true, frame: looks.frame }); }
    return;
  }
  k.patch(18, 7, (u, v) => { const w = (u - 0.5) * PI, q = (v * PI) / 2; return G(r * cos(q) * sin(w), y0 + r * sin(q), D + r * cos(q) * cos(w)); }, { ...looks.half, from, uv: (u, v) => [u * 6, 1 - v] });
  for (let i = 0; i < n; i++) {
    const w = (-90 + ((i + 0.5) / n) * 180) * RAD, q = r * 0.985 - 0.04, base = G(q * sin(w), y0 + 0.45, D + q * cos(w)), o = G(0, y0 + 0.45, D), d: Vec3 = [base[0] - o[0], 0, base[2] - o[2]], l = Math.hypot(d[0], d[2]);
    k.window(along(base, [-d[0] / l, 0, -d[2] / l], 0.12, UP, 0), [-d[2] / l, 0, d[0] / l], UP, min(1.3, ((r * PI) / n) * 0.5), min(2.1, r * 0.42), { layer: e.stained ? 'stained' : 'window', beam: i % 2 === 0, frame: looks.frame });
  }
}

function tympanum(k: Skin, c: CoverSpec, y: Tympanum): void {
  const { s, t, spring, ceiling: y0, looks } = c, P = (a: number, h: number, o: number): Vec3 => sidePoint(y.side, a, h, o), o = s + t, from = P(0, spring, 0);
  k.patch(24, 12, (u, v) => { const a = (u * 2 - 1) * s; return P(a, y0 + v * (spring - y0 + sqrt(max(0, s * s - a * a))), o); }, { ...looks.wall, from });
  k.patch(36, 1, (u, v) => { const r = s - v * 0.9; return P(r * cos(u * PI), spring + r * sin(u * PI), o - 0.06); }, { ...looks.stripes, from, uv: (u, v) => [u * s * 1.1, v] });
  for (const row of y.rows) for (let i = 0; i < row.n; i++) k.window(P((i - (row.n - 1) / 2) * row.pitch, row.y, o - 0.02), P(-1, 0, 0), UP, row.w, row.h, { beam: i % 2 === 0, frame: looks.frame, round: row.round, layer: y.stained ? 'stained' : 'window' });
}

const circle = (x: number, z: number, r: number, n = 28): Vec2[] => Array.from({ length: n }, (_, i) => [x + r * sin((i / n) * 2 * PI), z + r * cos((i / n) * 2 * PI)]);

/** Dome on four arches with half domes, niches, window walls and the ceiling around: everything above `ceiling`. */
export function cover(k: Skin, c: CoverSpec): void {
  dome(k, c);
  pendentives(k, c);
  for (const side of [0, 1, 2, 3] as const) greatArch(k, c, side);
  for (const h of c.halfDomes) halfDome(k, c, h);
  for (const y of c.tympana) tympanum(k, c, y);
  const { walls: w, domes = [], ceiling: y, looks } = c;
  k.slab([[-w.x, w.z0], [w.x, w.z0], [w.x, w.z1], [-w.x, w.z1]], [plan(c), ...domes.map((d) => circle(d.x, d.z, d.r))], y, { ...looks.ceiling, shade: 0.85 });
  for (const d of domes) {
    const from: Vec3 = [d.x, y, d.z], n = d.windows ?? 8;
    k.patch(28, 1, (u, v) => [d.x + d.r * sin(u * 2 * PI), y + v * 2, d.z + d.r * cos(u * 2 * PI)], { ...looks.wall, from });
    k.patch(28, 7, (u, v) => { const q = (v * PI) / 2, r = d.r * cos(q); return [d.x + r * sin(u * 2 * PI), y + 2 + d.r * 0.8 * sin(q), d.z + r * cos(u * 2 * PI)]; }, { ...looks.dome, from, uv: (u, v) => [u * 12, 1 - v] });
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * PI; k.window([d.x + (d.r - 0.03) * sin(a), y + 0.35, d.z + (d.r - 0.03) * cos(a)], [-cos(a), 0, sin(a)], UP, 0.8, 1.45, { frame: looks.frame }); }
    k.patch(28, 1, (u, v) => { const r = d.r + v * 0.6; return [d.x + r * sin(u * 2 * PI), y - 0.05, d.z + r * cos(u * 2 * PI)]; }, { layer: 'frieze', from: [d.x, 0, d.z], uv: (u, v) => [u * 26, v] });
  }
}

/* ---------------------------------------------------------------- below the vaults */

export interface ArcadeSpec {
  /** Foot of the columns, where the arches begin, top of the wall above them. */
  y: number; spring: number; top: number;
  depth?: number;
  column?: { r: number; tint: string; layer?: Look['layer'] };
  /** Width of the pier at both ends of every arch. */
  jamb?: number;
  wall: Look; stripes: Look;
  shade?: number;
}

/** One round arch per piece of the path, columns at the corners between them. */
export function arcade(k: Skin, path: readonly Vec2[], a: ArcadeSpec): void {
  const h = (a.depth ?? 0.9) / 2, shade = a.shade ?? 0.8, jamb = a.jamb ?? 0.45;
  for (let i = 0; i + 1 < path.length; i++) {
    const [x0, z0] = path[i]!, [x1, z1] = path[i + 1]!, l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, r = l / 2 - jamb;
    const p = (s: number, y: number, o: number): Vec3 => [x0 + dx * s - dz * o, y, z0 + dz * s + dx * o];
    const curve = (s: number): number => a.spring + sqrt(max(0, r * r - (s - l / 2) ** 2));
    for (const side of [-1, 1]) {
      const from = p(l / 2, a.spring, side * 9);
      k.patch(12, 1, (u, v) => { const s = u * l, y = curve(s); return p(s, y + v * (a.top - y), side * h); }, { ...a.wall, from, shade });
      k.patch(12, 1, (u, v) => { const q = u * PI, w = r + v * min(0.6, r * 0.22); return p(l / 2 + w * cos(q), a.spring + w * sin(q), side * (h + 0.04)); }, { ...a.stripes, from, shade, uv: (u, v) => [(u * PI * r) / 1.1, v] });
    }
    k.patch(12, 1, (u, v) => p(l / 2 + r * cos(u * PI), a.spring + r * sin(u * PI), (v * 2 - 1) * h), { ...a.stripes, from: p(l / 2, a.spring, 0), shade: shade * 0.8, uv: (u, v) => [(u * PI * r) / 1.1, v] });
    if (jamb > 0.05) for (const s of [0, l]) k.patch(1, 1, (u, v) => p(s === 0 ? u * jamb : l - u * jamb, a.spring + 0.001, (v * 2 - 1) * h), { layer: 'plain', tint: '#cfc6b2', from: p(l / 2, 0, 0), shade: 0.5 });
  }
  if (a.column) for (const [x, z] of path.slice(1, -1)) column(k, x, z, { ...a.column, y: a.y, h: a.spring - a.y, cap: (a.depth ?? 0.9) + 0.35, shade });
}

/** Column with base and capital. */
export function column(k: Skin, x: number, z: number, o: { r: number; tint: string; layer?: Look['layer']; y: number; h: number; cap: number; shade?: number }): void {
  if (o.y < 1) k.solids.push({ x, z, r: o.r * 1.3, h: o.h });
  const { r, y, h } = o, capH = min(1.2, h * 0.17), from = (p: Vec3): Vec3 => [x + (p[0] - x) * 9, p[1], z + (p[2] - z) * 9], turn = (prof: readonly Vec2[], look: Look, n = 14): void => {
    k.patch(n, prof.length - 1, (u, v) => { const [q, yy] = prof[Math.round(v * (prof.length - 1))]!; return [x + q * sin(u * 2 * PI), yy, z + q * cos(u * 2 * PI)]; }, { ...look, from, shade: o.shade });
  };
  turn([[r * 1.42, y], [r * 1.42, y + 0.18], [r * 1.18, y + 0.3], [r * 1.25, y + 0.42], [r * 1.02, y + 0.55]], { layer: 'plain', tint: '#d9d2c2' });
  turn([[r, y + 0.5], [r * 1.01, y + h * 0.35], [r * 0.9, y + h - capH]], { layer: o.layer ?? 'marble', tint: o.tint, size: [2.4, 3] });
  turn([[r * 0.98, y + h - capH - 0.1], [r * 1.05, y + h - capH], [r * 1.12, y + h - capH * 0.7], [o.cap * 0.5, y + h - capH * 0.22]], { layer: 'frieze', tint: '#efe4c8', size: [0.8, 1.1] });
  const s = o.cap / 2, box: readonly Vec2[] = [[-s, -s], [s, -s], [s, s], [-s, s], [-s, -s]];
  k.patch(4, 1, (u, v) => { const [a, b] = box[Math.round(u * 4)]!; return [x + a, y + h - capH * 0.22 + v * capH * 0.22, z + b]; }, { layer: 'plain', tint: '#e2dac8', from, shade: o.shade });
}

/** Rectangular pier with bands of different stone. */
export function pier(k: Skin, x: number, z: number, w: number, d: number, bands: ReadonlyArray<Look & { to: number }>, o: { ry?: number; shade?: number } = {}): void {
  k.solids.push({ x, z, w, d, ry: o.ry ?? 0, h: bands[bands.length - 1]!.to });
  const c = cos(o.ry ?? 0), s = sin(o.ry ?? 0), p = (a: number, y: number, b: number): Vec3 => [x + a * c + b * s, y, z - a * s + b * c], edge: readonly Vec2[] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = edge[i]!, [a1, b1] = edge[i + 1]!, l = Math.hypot(a1 - a, b1 - b);
    let y = 0;
    for (const { to, ...look } of bands) {
      const y0 = y;
      k.patch(max(1, Math.round(l / 1.8)), max(1, Math.round((to - y0) / 2.4)), (u, v) => p(a + (a1 - a) * u, y0 + v * (to - y0), b + (b1 - b) * u), { ...look, from: p((a + a1) * 4, y0, (b + b1) * 4), shade: o.shade, ...(look.layer === 'frieze' ? { uv: (u: number, v: number): Vec2 => [(u * l) / (to - y0), 1 - v] } : {}) });
      y = to;
    }
  }
}

/** Straight wall with bands and rows of windows; the hall lies on the left when walking from `a` to `b`. */
export function innerWall(k: Skin, a: Vec2, b: Vec2, bands: ReadonlyArray<Look & { to: number }>, rows: ReadonlyArray<{ y: number; n: number; w: number; h: number; stained?: boolean; beam?: boolean; skip?: (i: number) => boolean }>, frame: Look, shade = 1): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, n: Vec3 = [dz, 0, -dx], p = (s: number, y: number, o = 0): Vec3 => [a[0] + dx * s + n[0] * o, y, a[1] + dz * s + n[2] * o];
  let y = 0;
  for (const { to, ...look } of bands) {
    const y0 = y;
    k.patch(max(2, Math.round(l / 2.6)), max(1, Math.round((to - y0) / 2.6)), (u, v) => p(u * l, y0 + v * (to - y0)), { ...look, from: p(l / 2, y0, 20), shade, ...(look.layer === 'frieze' ? { uv: (u: number, v: number): Vec2 => [(u * l) / (to - y0), 1 - v] } : {}) });
    y = to;
  }
  for (const r of rows) for (let i = 0; i < r.n; i++) if (!r.skip?.(i)) k.window(p(((i + 0.5) / r.n) * l, r.y, 0.01), [-dx, 0, -dz], UP, r.w, r.h, { layer: r.stained ? 'stained' : 'window', beam: r.beam && i % 2 === 0, frame });
}

/** Half-round wall of an apse or any bent wall: `path` with the hall at `from`. */
export function bentWall(k: Skin, path: readonly Vec2[], y0: number, y1: number, look: Look, from: Vec3, shade = 1): void {
  const at: number[] = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]));
  const n = path.length - 1;
  k.patch(n, max(1, Math.round((y1 - y0) / 2.6)), (u, v) => { const [x, z] = path[Math.round(u * n)]!; return [x, y0 + v * (y1 - y0), z]; }, { ...look, from, shade, ...(look.layer === 'frieze' ? { uv: (u: number, v: number): Vec2 => [at[Math.round(u * n)]! / (y1 - y0), 1 - v] } : {}) });
}

/** Elephant foot: round pier with flutes that stand out, and a band of letters or leaves in the middle. */
export function flutedPier(k: Skin, x: number, z: number, r: number, h: number, stone: Look, painted: Look): void {
  k.solids.push({ x, z, r: r + 0.1, h });
  const from = (p: Vec3): Vec3 => [x + (p[0] - x) * 6, p[1], z + (p[2] - z) * 6], flute = (u: number): number => r - 0.2 + 0.2 * Math.abs(sin(u * 20 * PI)), smooth = (): number => r + 0.12;
  const part = (y0: number, y1: number, rad: (u: number) => number, look: Look, n: number, band = false): void => { k.patch(n, max(1, Math.round((y1 - y0) / 2.4)), (u, v) => [x + rad(u) * sin(u * 2 * PI), y0 + v * (y1 - y0), z + rad(u) * cos(u * 2 * PI)], { ...look, from, ...(band ? { uv: (u: number, v: number): Vec2 => [Math.round((2 * PI * r) / (y1 - y0)) * u, 1 - v] } : {}) }); };
  part(0, 0.55, () => r + 0.2, stone, 28);
  part(0.55, h * 0.46, flute, stone, 120);
  part(h * 0.46, h * 0.46 + 1.25, smooth, { layer: 'frieze' }, 40, true);
  part(h * 0.46 + 1.25, h - 1.1, flute, painted, 120);
  part(h - 1.1, h, () => r + 0.22, { layer: 'frieze', tint: '#fff2d8' }, 40, true);
}

/** Prayer niche that stands out from the wall behind it. `z` = its front, the hall is at smaller z. */
export function mihrab(k: Skin, z: number, o: { w: number; h: number; r: number; depth: number; stone: Look; text?: string }): void {
  const { w, h, r, depth: d } = o, spring = h * 0.5, from: Vec3 = [0, spring, z - 9], side = w / 2 - r;
  for (const s of [-1, 1]) pier(k, s * (r + side / 2), z + d / 2, side, d, [{ ...o.stone, to: h }]);
  k.patch(16, 3, (u, v) => { const x = (u * 2 - 1) * r, y = spring + (1 - Math.abs(x) / r) ** 0.62 * r * 1.35; return [x, y + v * (h - y), z]; }, { ...o.stone, from });
  k.patch(16, 5, (u, v) => { const q = (u - 0.5) * PI; return [r * sin(q), v * spring, z + (d - 0.05) * cos(q)]; }, { ...o.stone, tint: '#cfc6b4', from, shade: 0.8 });
  // Stalactite hood, drawn as rings that step inwards.
  k.patch(24, 9, (u, v) => { const q = (u - 0.5) * PI, j = Math.floor(v * 9) / 9, f = (1 - j) ** 0.8 * (1 - 0.06 * Math.abs(sin(u * 12 * PI))); return [r * f * sin(q), spring + v * r * 1.35, z + (d - 0.05) * f * cos(q)]; }, { layer: 'frieze', from, size: [1.2, 0.7] });
  k.patch(4, 1, (u, v) => [(u - 0.5) * (w + 0.5), h + v * 0.7, z - 0.12], { layer: 'frieze', from, uv: (u, v) => [u * (w / 0.7), 1 - v] });
  k.patch(4, 2, (u, v) => [(u - 0.5) * w * (1 - v * 0.75), h + 0.7 + v * 1.7, z], { layer: 'plain', tint: '#c9a04a', from });
  if (o.text) { const b = letterBox(o.text), f = min((w * 0.86) / b.w, 0.55 / b.h);
    k.patch(4, 1, (u, v) => [(u - 0.5) * w * 0.94, h * 0.83 + (v - 0.5) * 0.86, z - 0.03], { layer: 'plain', tint: '#1f3f52', from });
    k.letters(o.text, (x, y) => [-(x - b.x) * f, h * 0.83 + (y - b.y) * f, z - 0.05], from, '#f2c65e'); }
}

export function letterBox(text: string): { x: number; y: number; w: number; h: number } {
  const p = text.split(/[|/ ]/).map((q) => q.split(',').map(Number)), xs = p.map((q) => q[0]!), ys = p.map((q) => q[1]!), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

/** Round board with a name in gold on dark green. */
export function roundel(k: Skin, at: Vec3, right: Vec3, r: number, text: string): void {
  const tilt = 0.16, n0: Vec3 = [-right[2], 0, right[0]], up: Vec3 = [n0[0] * sin(tilt), cos(tilt), n0[2] * sin(tilt)], n: Vec3 = [right[1] * up[2] - right[2] * up[1], right[2] * up[0] - right[0] * up[2], right[0] * up[1] - right[1] * up[0]], from = along(at, right, 0, up, 0, n, 30);
  const ring = (r0: number, r1: number, out: number, tint: string): void => { k.patch(40, 1, (u, v) => { const q = r0 + (r1 - r0) * v; return along(at, right, q * sin(u * 2 * PI), up, q * cos(u * 2 * PI), n, out); }, { layer: 'plain', tint, from, shade: 0.9 }); };
  ring(0.001, r, 0.05, '#1d3a30'); ring(r * 0.93, r, 0.12, '#dcae48'); ring(r * 0.86, r * 0.88, 0.1, '#dcae48');
  k.patch(40, 1, (u, v) => along(at, right, r * sin(u * 2 * PI), up, r * cos(u * 2 * PI), n, 0.12 - v * 0.3), { layer: 'plain', tint: '#7a5a22', from: (p) => along(p, sub3(p, at), 3, up, 0) });
  const b = letterBox(text), f = min((r * 1.42) / b.w, (r * 1.12) / b.h);
  k.letters(text, (x, y) => along(at, right, (x - b.x) * f, up, (y - b.y) * f, n, 0.12), from, '#efc254');
}
const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Medallion in the crown of the dome with a verse running round it. */
export function domeVerse(k: Skin, c: CoverSpec, text: string, repeats: number, r: number, ground: string): void {
  const b = letterBox(text), mid = r * 0.72, f = ((2 * PI * mid) / repeats) * (0.94 / b.w), from: Vec3 = [0, c.spring, 0], y = (q: number): number => domeAt(c, q) - 0.14;
  k.patch(56, 8, (u, v) => { const q = r * v; return [q * sin(u * 2 * PI), y(q), q * cos(u * 2 * PI)]; }, { layer: 'plain', tint: ground, from });
  for (const [q0, q1] of [[r * 0.965, r * 1.02], [r * 0.4, r * 0.43]] as const) k.patch(56, 1, (u, v) => { const q = q0 + (q1 - q0) * v; return [q * sin(u * 2 * PI), y(q) - 0.12, q * cos(u * 2 * PI)]; }, { layer: 'plain', tint: '#e0b24a', from });
  k.patch(48, 2, (u, v) => { const q = r * 0.4 * v; return [q * sin(u * 2 * PI), y(q) - 0.1, q * cos(u * 2 * PI)]; }, { ...c.looks.dome, from, uv: (u, v) => [u * 8, v * 0.9] });
  for (let i = 0; i < repeats; i++) k.letters(text, (x, h) => { const a = ((x - b.x) * f) / mid + (i / repeats) * 2 * PI, q = mid + (h - b.y) * f; return [-q * sin(a), y(q) - 0.2, -q * cos(a)]; }, from, '#f0c55c');
}
