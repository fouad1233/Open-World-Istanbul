import type { OpeningShape, OpeningSpec, Vec2, WindowOptions } from '@contracts';
import { type B, plate } from './parts.ts';

/** One row of equal windows over a whole facade. */
export interface WindowRow {
  /** Sill height. */
  y: number;
  w: number;
  h: number;
  shape?: OpeningShape;
  window?: Omit<WindowOptions, 'shape'>;
  /** Every window but these axes, counted from the left. */
  skip?: readonly number[];
}

export interface MasonryOptions {
  length: number;
  h: number;
  /** Number of window axes. */
  axes: number;
  rows: readonly WindowRow[];
  mat: string;
  color?: string;
  /** Other openings: doors, great windows. */
  extra?: readonly OpeningSpec[];
  /** Coloured courses over the whole wall, left out at the openings. */
  stripes?: { mat: string; color?: string; step: number; h: number; from?: number; to?: number };
  /** The wall runs round a tower with this radius. */
  radius?: number;
  t?: number;
  glass?: string;
}

/** Openings of the rows of a facade, for `b.wall`. */
function openings(o: MasonryOptions): OpeningSpec[] {
  const step = o.length / o.axes;
  return [...o.rows.flatMap((r) => Array.from({ length: o.axes }, (_, i) => i).filter((i) => !r.skip?.includes(i)).map((i): OpeningSpec => ({
    x: (i + 0.5) * step, y: r.y, w: r.w, h: r.h, ...(r.shape ? { shape: r.shape } : {}), window: { glass: o.glass ?? 'window', frame: 'wood-dark', ...r.window },
  }))), ...(o.extra ?? [])];
}

/** Stone or brick front with rows of windows, outer face on z = 0 looking to -Z: real reveals near, painted windows far, a plain wall on the skyline. */
export function masonry(b: B, o: MasonryOptions): void {
  const { length, h, t = 0.5, radius, glass = 'window' } = o, list = openings(o), round = radius ? { radius } : {};
  b.mat(o.mat, o.color);
  if (b.lod === 0) b.wall(length, h, t, list, { glass: 'none', frame: 'none', reveal: 0.28, ...round });
  else {
    b.wall(length, h, t, [], round);
    if (b.lod === 2) return;
    b.mat(glass);
    for (const p of list) {
      const s = p.x - length / 2, a = radius ? s / radius : 0;
      // Far windows are single faces a hand in front of the wall.
      const face = (c: B): void => void c.quad([p.w / 2, p.y, -0.06], [-p.w / 2, p.y, -0.06], [-p.w / 2, p.y + p.h, -0.06], [p.w / 2, p.y + p.h, -0.06]);
      if (radius) b.at({ x: -radius * Math.sin(a), z: radius - radius * Math.cos(a), ry: a }, face);
      else b.at(-s, 0, 0, face);
    }
  }
  if (o.stripes && !radius) stripes(b, o, list);
}

function stripes(b: B, o: MasonryOptions, list: readonly OpeningSpec[]): void {
  const { mat, color, step, h, from = step, to = o.h } = o.stripes!, every = b.lod === 0 ? 1 : 2;
  b.mat(mat, color);
  for (let y = from, i = 0; y + h <= to + 1e-6; y += step, i++) {
    if (i % every) continue;
    const holes = list.filter((p) => p.y - 0.15 < y + h && p.y + p.h + 0.15 > y).map((p): Vec2 => {
      // Round heads leave more wall free near the crown.
      const over = p.shape && p.shape !== 'rect' ? Math.max(0, y - (p.y + p.h - p.w / 2)) / (p.w / 2) : 0;
      const half = (p.w / 2) * Math.sqrt(Math.max(0, 1 - over * over)) + 0.24;
      return [p.x - half, p.x + half];
    }).sort((p, q) => p[0] - q[0]);
    let s = 0;
    for (const [l, r] of [...holes, [o.length, o.length] as Vec2]) {
      if (l - s > 0.12) b.box(l - s, h, 0.05, { x: o.length / 2 - (s + l) / 2, y, z: 0, skip: 'k' });
      s = Math.max(s, r);
    }
  }
}

/** Moorish arch whose circle closes again below its middle: clear radius `r`, crown at `h`. */
export interface HorseshoeOptions {
  r?: number;
  h?: number;
  /** Width of the ring of two-coloured stones. */
  band?: number;
  colors?: readonly [string, string];
  glass?: 'stained-glass' | 'glass-lit' | 'window' | 'none';
  door?: boolean;
}

/** The hole a `horseshoeArch` needs in `b.wall`; `x` from the left end seen from outside. */
export const horseshoeHole = (x: number, r: number, h: number, y = 0): OpeningSpec => ({ x, y, w: 2 * r, h, shape: 'round' });

/** Horseshoe arch before a wall (face at z = 0): jambs that narrow the circle, two-coloured stones, square frame, stained glass and a wooden door. */
export function horseshoeArch(b: B, o: HorseshoeOptions = {}): void {
  const { r = 1.3, h = 4.6, band = 0.42, colors = ['#a8503c', '#e8dfcb'], glass = 'stained-glass', door = false } = o, cy = h - r, low = -0.62;
  if (b.lod === 2) return;
  const n = b.detail ? 17 : 7, foot = cy + r * Math.sin(low), jamb = r * Math.cos(low);
  for (let i = 0; i < n; i++) {
    const a = low + ((Math.PI - 2 * low) * i) / n, e = low + ((Math.PI - 2 * low) * (i + 1)) / n, m = (a + e) / 2;
    const at = (R: number, t: number): Vec2 => [R * Math.cos(t), cy + R * Math.sin(t)];
    b.mat('limestone-smooth', colors[i % 2]!);
    plate(b, [at(r, a), at(r + band, a), at(r + band, m), at(r + band, e), at(r, e), at(r, m)], 0.14, { z: 0.02 });
  }
  b.mat('marble', '#ddd5c4').mirrorX((c) => {
    c.box(r + band - jamb, foot, 0.2, { x: (r + band + jamb) / 2, z: 0 });
    if (c.detail) c.box(r + band - jamb + 0.16, 0.16, 0.34, { x: (r + band + jamb) / 2 - 0.03, y: foot - 0.16, z: -0.02 }).box(r + band - jamb + 0.12, 0.3, 0.3, { x: (r + band + jamb) / 2, z: -0.02 });
  });
  if (glass === 'none') return;
  const pane = Array.from({ length: 17 }, (_, i): Vec2 => { const a = low + ((Math.PI - 2 * low) * i) / 16; return [r * Math.cos(a), cy + r * Math.sin(a)]; });
  b.mat(glass);
  plate(b, pane, 0.03, { z: 0.24 });
  if (door) b.door(jamb * 2, foot, { z: 0.22, style: 'panel', leaves: 2, leaf: 'wood-dark', frame: 'wood-dark' });
  else b.mat('window').box(jamb * 2, foot, 0.03, { z: 0.22 });
  if (!b.detail) return;
  b.mat('wood-dark').box(jamb * 2, 0.14, 0.12, { y: foot - 0.07, z: 0.2 });
  for (const a of [0.45, 0.95, Math.PI / 2, Math.PI - 0.95, Math.PI - 0.45]) b.at({ y: cy, z: 0.19, rz: a - Math.PI / 2 }, (c) => c.box(0.06, r, 0.05));
  b.torus(r * 0.36, 0.035, { y: cy, z: 0.19, segments: 14 });
}

/** Round window with a stone ring and stained glass on a wall face, middle at y = 0. */
export function roseWindow(b: B, r = 1.1, o: { x?: number; y?: number; z?: number; petals?: number } = {}): void {
  const n = [24, 12, 8][b.lod]!, petals = o.petals ?? 8;
  if (b.lod === 2) return;
  b.at(o.x ?? 0, o.y ?? 0, o.z ?? 0, (c) => {
    const ring = (R: number): Vec2[] => Array.from({ length: n }, (_, i): Vec2 => [R * Math.cos((i / n) * 2 * Math.PI), R * Math.sin((i / n) * 2 * Math.PI)]);
    c.mat('stained-glass');
    plate(c, ring(r), 0.05, { z: 0.02 });
    c.mat('marble', '#e4dccb');
    plate(c, ring(r * 1.2), 0.16, { z: 0.02, holes: [ring(r)] });
    if (!c.detail) return;
    for (let i = 0; i < petals; i++) c.at({ rz: (i / petals) * Math.PI * 2, z: -0.05 }, (d) => d.box(0.07, r, 0.06));
    plate(c, ring(r * 0.3), 0.1, { z: 0 });
  });
}
