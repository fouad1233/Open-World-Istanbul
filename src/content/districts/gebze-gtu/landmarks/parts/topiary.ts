/** Clipped green: eggs and spirals of cypress, hedges along a line. A dark body stops the light, twigs on its skin give it the rough edge. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { SeededRng } from '@core';
import { boughs } from '@kit/plants/boughs.ts';
import { shade, spray, unit, type Spray } from '@kit/plants/growth.ts';

export interface Leaf {
  mat: string;
  tints: readonly string[];
  /** Colour of the body behind the twigs. */
  body: string;
}

export const CYPRESS: Leaf = { mat: 'leaves-cypress', tints: ['#5f8a2e', '#6d9a36', '#527b28', '#7ba53f'], body: '#3d5a22' };
/** Grey-green creeping juniper, and the santolina hedges beside the walks. */
export const JUNIPER: Leaf = { mat: 'leaves-cypress', tints: ['#6f7d63', '#808f70', '#5f6d55', '#93a181'], body: '#3a4433' };
export const GREY_HEDGE: Leaf = { mat: 'leaves-cypress', tints: ['#71876a', '#81977a', '#61775a', '#94a88c'], body: '#435440' };
/** Barberry: more twig than leaf, brown and dark red in winter. */
export const BARBERRY: Leaf = { mat: 'leaves', tints: ['#6d5638', '#7c4a36', '#5f5a38', '#86653f'], body: '#4a3b2a' };

interface Skin {
  leaf: Leaf;
  /** Point of the surface; `u` runs round or along, `v` from the foot to the top (or over to the other foot). The outside lies to the left of `v` for somebody who follows `u`. */
  at: (u: number, v: number) => Vec3;
  /** Pieces of the body along `u` and `v` at LOD 0. */
  grid: readonly [number, number];
  /** Number of twigs at LOD 0, their length, and how much they stand up instead of out: 0 to 1. */
  twigs: number;
  length: number;
  up: number;
  seed: number;
  /** Highest point, so that the large twigs of LOD 1 do not outgrow it. */
  top: number;
}

function skin(b: ModelBuilderApi, s: Skin): void {
  const k = b.lod === 0 ? 1 : b.lod === 1 ? 2 : 4, [nu, nv] = [Math.max(3, Math.round(s.grid[0] / k)), Math.max(2, Math.round(s.grid[1] / k))], e = 1e-3;
  const normal = (u: number, v: number): readonly [Vec3, number] => {
    const [a, c, d, f] = [s.at(u - e, v), s.at(u + e, v), s.at(u, Math.max(0, v - e)), s.at(u, Math.min(1, v + e))], p = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const, q = [f[0] - d[0], f[1] - d[1], f[2] - d[2]] as const;
    const n: Vec3 = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...n);
    return [l > 1e-12 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 1, 0], l];
  };
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  let area = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [n, l] = normal(i / nu, j / nv), p = s.at(i / nu, j / nv);
    area = Math.max(area, l);
    positions.push(...p);
    normals.push(...n);
    uvs.push(i * 0.35, p[1]);
    if (i < nu && j < nv) {
      const q = j * (nu + 1) + i;
      indices.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1);
    }
  }
  b.mat('hedge', s.leaf.body).ao(b.detail ? 0.7 : 0.9).mesh(positions, indices, { normals, uvs }).ao(1);
  if (b.lod === 2) return;
  const rng = new SeededRng(s.seed), list: Spray[] = [];
  for (let i = 0, tries = 0; i < s.twigs && tries < s.twigs * 8; tries++) {
    const [u, v] = [rng.next(), rng.next()], [n, l] = normal(u, v);
    if (l < rng.next() * area) continue;
    i++;
    const p = s.at(u, v), length = s.length * rng.range(0.7, 1.25), to = unit([n[0] * (1 - s.up * 0.6) + rng.range(-0.45, 0.45), n[1] * 0.5 + s.up + rng.range(-0.2, 0.35), n[2] * (1 - s.up * 0.6) + rng.range(-0.45, 0.45)]);
    list.push({
      mat: s.leaf.mat, at: [p[0] - n[0] * length * 0.4, Math.max(0.01, p[1] - n[1] * length * 0.4 - length * 0.25 * s.up), p[2] - n[2] * length * 0.4], to, face: unit([n[0] + rng.range(-0.6, 0.6), n[1] + 0.2, n[2] + rng.range(-0.6, 0.6)]), length, width: length * rng.range(0.45, 0.7),
      normal: [n[0], n[1] + 0.25, n[2]], ao: Math.min(1, 0.55 + 0.3 * n[1] + 0.25 * rng.next()), tint: shade(rng.pick(s.leaf.tints), rng.range(0.85, 1.12)),
    });
  }
  for (const t of b.detail ? list : boughs(list, Math.ceil(list.length / 9), s.top, 1)) spray(b, rng, t);
  b.ao(1);
}

export interface Clipped {
  h: number;
  /** Largest radius. */
  r: number;
  /** Radius at height 0..1 as part of `r`. */
  outline: (t: number) => number;
  /** Turns of the spiral from the foot to the top; 0 = plain body. */
  turns?: number;
  leaf?: Leaf;
  seed?: number;
}

/** Tall egg with its thick end up. */
export const egg = (t: number): number => Math.sqrt(Math.max(0, 1 - ((t - 0.62) / (t < 0.62 ? 0.8 : 0.4)) ** 2));
/** Fat candle: nearly straight sides, a pointed cap. */
export const candle = (t: number): number => (t < 0.72 ? 0.8 + 0.2 * Math.sin((t / 0.72) * Math.PI) : Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.29) ** 2)) * 0.8 + 0.02);

/** Free-standing clipped cypress. A spiral is one groove that climbs round it and leaves fat, leaning cushions. */
export function clipped(b: ModelBuilderApi, o: Clipped): void {
  const { h, r, outline, turns = 0, leaf = CYPRESS, seed = 1 } = o;
  const at = (u: number, v: number): Vec3 => {
    const a = u * Math.PI * 2, wave = turns ? Math.abs(Math.sin(Math.PI * (v * turns + u + seed * 0.37))) ** 0.55 : 1;
    const deep = turns ? 0.62 + 0.38 * wave : 1, k = r * outline(v) * deep * (1 + 0.03 * Math.sin(a * 3 + v * 9 + seed));
    return [Math.cos(a) * k, v * h, -Math.sin(a) * k];
  };
  skin(b, { leaf, at, grid: [turns ? 26 : 18, turns ? Math.round(turns * 9) : 14], twigs: Math.round(h * r * (turns ? 620 : 420)), length: 0.17, up: 0.55, seed, top: h });
  b.collideCylinder(r * 0.7, h);
}

export interface Hedge {
  w: number;
  h: number;
  leaf?: Leaf;
  seed?: number;
  /** Twigs per metre at LOD 0 and their length: long and few for a loose hedge. */
  twigs?: number;
  length?: number;
  /** 0..1: how far the top goes up and down. */
  rough?: number;
  closed?: boolean;
  /** Stops people. Default yes. */
  solid?: boolean;
}

/** Hedge with a round back along a line on the ground, its ends rounded off. */
export function hedgeRow(b: ModelBuilderApi, path: readonly Vec3[], o: Hedge): void {
  const { w, h, leaf = GREY_HEDGE, seed = 1, twigs = 150, length = 0.16, rough = 0.1, closed = false, solid = true } = o, line = closed ? [...path, path[0]!] : path, at: number[] = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![2] - line[i - 1]![2]));
  const total = at.at(-1)!;
  const along = (s: number): readonly [Vec3, number, number] => {
    let i = 1;
    while (i < line.length - 1 && at[i]! < s) i++;
    const [p, q] = [line[i - 1]!, line[i]!], l = at[i]! - at[i - 1]! || 1, t = (s - at[i - 1]!) / l;
    return [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], (q[0] - p[0]) / l, (q[2] - p[2]) / l];
  };
  const point = (u: number, v: number): Vec3 => {
    const s = Math.min(1, Math.max(0, u)) * total, [p, dx, dz] = along(s), a = v * Math.PI;
    // Super-ellipse: upright sides, a flat round back; the ends close like a loaf.
    const c = Math.cos(a), z = Math.sin(a), side = Math.sign(c) * Math.abs(c) ** 0.7, up = z ** 0.55, d = Math.min(s, total - s) / (w * 0.6), end = closed || d >= 1 ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d) ** 2));
    const lump = 1 + rough * (Math.sin(s * 2.1 + seed) * 0.6 + Math.sin(s * 5.3 + seed * 2) * 0.4);
    return [p[0] - dz * side * (w / 2) * end * lump, p[1] - 0.04 + up * h * (0.35 + 0.65 * end) * lump * (end > 0 ? 1 : 0.4), p[2] + dx * side * (w / 2) * end * lump];
  };
  skin(b, { leaf, at: point, grid: [Math.max(4, Math.round(total / 0.35)), 8], twigs: Math.round(total * twigs), length, up: 0.6, seed, top: h * 1.15 + Math.max(...line.map((p) => p[1])) });
  if (!solid) return;
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1]!, line[i]!], l = Math.hypot(q[0] - p[0], q[2] - p[2]);
    b.collideBox(l, h * 0.9, w * 0.8, { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, z: (p[2] + q[2]) / 2, ry: Math.atan2(-(q[2] - p[2]), q[0] - p[0]) });
  }
}
