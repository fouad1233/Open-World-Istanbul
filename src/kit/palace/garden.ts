import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { pedestal } from './columns.ts';
import { urn } from './entablature.ts';
import { crystalLamp } from './ironwork.ts';
import { lay, MASONRY, type Stone } from './stone.ts';

const MARBLE = MASONRY.marble.trim, WATER = '#3f6a68';

/** Geometry of a formal bed. */
export interface ParterreOptions {
  w?: number;
  d?: number;
  /** Colours of the flowers, from the middle outwards. */
  flowers?: readonly string[];
  /** Clipped cones at the corners. */
  cones?: boolean;
}

/** Formal bed of a palace garden: box hedges in scrolls around flower mounds on pale gravel, clipped cones at the corners. Centred, y = 0. */
export function parterre(b: ModelBuilderApi, o: ParterreOptions = {}): void {
  const w = o.w ?? 14, d = o.d ?? 9, flowers = o.flowers ?? ['#c8324a', '#e8b23a', '#d86a9a'], n = b.lod === 0 ? 14 : 6;
  const hedge = (path: readonly Vec3[], hh = 0.42, t = 0.17, closed = false): void => void b.mat('hedge', '#4f7040').sweep([[-t, 0], [t, 0], [t * 0.85, hh], [-t * 0.85, hh], [-t, 0]], path, { closed, capEnds: !closed });
  const rect = (x: number, z: number): Vec3[] => [[x, 0, -z], [-x, 0, -z], [-x, 0, z], [x, 0, z]];
  b.mat('grass').box(w, 0.04, d, { skip: 'b' });
  if (b.lod === 2) return;
  hedge(rect(w / 2 - 0.2, d / 2 - 0.2), 0.5, 0.2, true);
  b.mat('gravel', '#d9cdb2').box(w - 2.2, 0.03, d - 2.2, { y: 0.04, skip: 'b' });
  const mound = (x: number, z: number, r: number, k: number): void => { b.mat('hedge', flowers[k % flowers.length]!).dome(r, { x, z, y: 0.04, rise: 0.34, segments: 12 }); };
  // A ring in the middle and four pairs of scrolls that mirror each other.
  const R = Math.min(w, d) * 0.17;
  hedge(Array.from({ length: n }, (_, i): Vec3 => [R * Math.cos((-i / n) * Math.PI * 2), 0.04, R * Math.sin((-i / n) * Math.PI * 2)]), 0.4, 0.15, true);
  mound(0, 0, R * 0.82, 0);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const cx = sx * w * 0.29, cz = sz * d * 0.2, k = Math.min(w * 0.13, d * 0.19);
    hedge(Array.from({ length: n + 1 }, (_, i): Vec3 => { const t = (i / n) * Math.PI * 3.1, r = k * (1 - (i / n) * 0.72); return [cx - sx * r * Math.cos(t), 0.04, cz - sz * r * Math.sin(t) * -1]; }), 0.36, 0.12);
    mound(cx + sx * k * 0.05, cz, k * 0.3, 1);
    mound(sx * (w / 2 - 1.75), sz * (d / 2 - 1.75), 0.55, 2);
    if (o.cones !== false) b.mat('hedge', '#3f6138').cone(0.55, 1.9, { x: sx * (w / 2 - 0.35), z: sz * (d / 2 - 0.35), segments: b.lod ? 6 : 12 });
  }
  if (b.detail) for (const s of [1, -1]) {
    b.mat('hedge', flowers[1]!).box(w * 0.34, 0.26, 0.55, { y: 0.04, z: s * (d / 2 - 0.85), bevel: 0.1 });
    b.mat('hedge', flowers[0]!).box(0.55, 0.26, d * 0.3, { y: 0.04, x: s * (w / 2 - 0.85), bevel: 0.1 });
  }
}

/** Swan of white marble that spreads its wings; looks to -Z, `h` to the top of the head. */
export function swan(b: ModelBuilderApi, o: { h?: number; stone?: Stone } = {}): void {
  const k = (o.h ?? 1.3) / 1.3;
  if (b.lod === 2) return;
  lay(b, o.stone ?? MARBLE).at({ s: k }, () => {
    const ring = (rx: number, ry: number, y: number): Vec2[] => Array.from({ length: 10 }, (_, i): Vec2 => { const t = (i / 10) * Math.PI * 2; return [rx * Math.cos(t), y + ry * Math.sin(t)]; });
    b.loft([{ z: -0.5, outline: ring(0.08, 0.1, 0.4) }, { z: -0.36, outline: ring(0.21, 0.22, 0.34) }, { z: -0.05, outline: ring(0.29, 0.28, 0.3) }, { z: 0.3, outline: ring(0.2, 0.19, 0.33) }, { z: 0.62, outline: ring(0.05, 0.04, 0.48) }], { smooth: true, capStart: true, capEnd: true, between: b.lod ? 0 : 1 });
    // Neck in the shape of an S, thinner towards the head.
    const neck: Vec3[] = [[0, 0.42, -0.42], [0, 0.62, -0.62], [0, 0.85, -0.6], [0, 1.02, -0.47], [0, 1.18, -0.48], [0, 1.24, -0.6]];
    b.tube(neck, 0.062, { segments: b.lod ? 4 : 7, elbow: 0.08 });
    b.at({ x: 0, y: 1.2, z: -0.66, rx: 0.25 }, () => b.sphere(0.085, { squash: 0.85, segments: 7 }).at({ y: 0.02, z: -0.08, rx: -Math.PI / 2 }, () => b.cone(0.04, 0.16, { segments: 5 })));
    b.mirrorX(() => {
      for (let i = 0; i < (b.lod ? 1 : 4); i++) b.at({ x: 0.2 + i * 0.025, y: 0.34 + i * 0.03, z: -0.24 + i * 0.13, rz: -0.55 - i * 0.04, ry: 0.25 }, () => b.box(0.035, 0.62 - i * 0.07, 0.34, { taper: [1, 0.35] }));
    });
  });
}

/** Marble basin of a palace garden with a tiered fountain in the middle. */
export interface BasinFountainOptions {
  /** Outer radius of the pool. */
  r?: number;
  /** Bowls above each other. */
  tiers?: number;
  /** Swans around the foot, as in the first garden of Dolmabahçe. */
  swans?: number;
  /** Water jets that rise and fall. */
  jets?: boolean;
  stone?: Stone;
}

/** Round pool with a tiered marble fountain, water jets and, on request, swans around its foot. Centred. */
export function basinFountain(b: ModelBuilderApi, o: BasinFountainOptions = {}): void {
  const r = o.r ?? 5, tiers = o.tiers ?? 2, stone = o.stone ?? MARBLE, sides = b.lod === 0 ? 32 : b.lod === 1 ? 14 : 8;
  b.collideCylinder(r, 0.65);
  lay(b, stone).lathe([[r + 0.25, 0], [r + 0.25, 0.12], [r, 0.18], [r, 0.42], [r + 0.16, 0.52], [r + 0.16, 0.65], [r - 0.34, 0.65], [r - 0.34, 0.2]], { segments: sides, caps: false });
  b.mat('glass-dark', WATER).cylinder(r - 0.3, 0.02, { y: 0.42, segments: sides });
  if (b.lod === 2) return;
  const jet = (reach: number, rise: number, y: number, count: number, at: number): void => { b.mat('white', '#dff0f2').ring(count, at, () => b.tube(Array.from({ length: 6 }, (_, i): Vec3 => { const t = i / 5; return [0, y + rise * 4 * t * (1 - t) - (y - 0.42) * t * t, -reach * t]; }), 0.014, { segments: 3 })); };
  let y = 0.2;
  b.collideCylinder(r * 0.16, 2.4);
  for (let i = 0; i < tiers; i++) {
    const R = r * 0.36 * 0.62 ** i, up = 1.35 * 0.8 ** i;
    lay(b, stone).lathe([[R * 0.42, y], [R * 0.42, y + 0.12], [R * 0.16, y + 0.28], [R * 0.24, y + up * 0.5], [R * 0.12, y + up * 0.74], [R * 0.5, y + up * 0.86], [R * 0.95, y + up], [R, y + up + 0.1], [R * 0.9, y + up + 0.1], [R * 0.7, y + up]], { segments: b.lod ? 10 : 20, caps: false });
    b.mat('glass-dark', WATER).cylinder(R * 0.88, 0.02, { y: y + up + 0.05, segments: b.lod ? 10 : 20 });
    if (b.detail && o.jets !== false) jet(R * 0.45, 0.12, y + up + 0.06, 10 - i * 2, R * 0.98);
    y += up;
  }
  lay(b, stone).at(0, y, 0, () => b.lathe([[0.16, 0], [0.07, 0.15], [0.17, 0.4], [0.1, 0.6], [0, 0.72]], { segments: 8, caps: false }));
  if (b.detail && o.jets !== false) { b.mat('white', '#e6f4f5').cylinder(0.035, 1, { y: y + 0.65, top: 0.01, segments: 5 }); jet(r * 0.5, 0.9, 0.44, 8, r * 0.36); }
  const swans = o.swans ?? 0;
  if (swans) b.ring(swans, r * 0.55, () => { pedestal(b, { w: 0.8, h: 0.62, stone }); b.at(0, 0.62, 0, () => swan(b, { h: 1.5, stone })); });
  b.light([0, 0.7, -r * 0.6], { color: '#ffe0b0', intensity: 120, range: 11, when: 'night' });
}

/** Formal front garden of a palace: fountain with swans in the middle, parterres around it, gravel walks, urns and crystal lamps. Centred, `w` along x. */
export function palaceGarden(b: ModelBuilderApi, o: { w?: number; d?: number; fountain?: BasinFountainOptions } = {}, shared?: Parts): void {
  const w = o.w ?? 56, d = o.d ?? 40, path = 4.5, r = o.fountain?.r ?? 5.2, nx = Math.max(1, Math.round((w - path) / 2 / 18)), bw = ((w - path) / 2 - path) / nx - 1, bd = (d - path) / 2 - path;
  withParts(b, shared, (parts) => {
    b.mat('gravel', '#d5c8ab').box(w, 0.02, d, { skip: 'b' });
    basinFountain(b, { swans: 6, ...o.fountain, r });
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      for (let i = 0; i < nx; i++) {
        // The bed next to the fountain gives way to the round place.
        const x0 = path / 2 + (i === 0 ? r * 0.62 : 0) + i * (bw + 1), x1 = path / 2 + (i + 1) * (bw + 1) - 1;
        b.at(sx * ((x0 + x1) / 2), 0.02, sz * (path / 2 + bd / 2 + 0.9), () => parterre(b, { w: x1 - x0, d: bd - 0.6 }));
      }
      for (let i = 0; i <= nx; i++) parts.add('garden-lamp', { x: sx * (path / 2 + 0.2 + i * (bw + 1) - (i ? 0.5 : -r * 0.62 + 0.6)), z: sz * (path / 2 + 0.35) }, () => crystalLamp(b, { light: false }));
      for (const x of [w / 2 - 1.2, path / 2 + 0.4]) parts.add('garden-urn', { x: sx * x, z: sz * (d / 2 - 1.2) }, () => { pedestal(b, { w: 0.85, h: 1, stone: MARBLE }); b.at(0, 1, 0, () => urn(b, { h: 1.25, open: true, stone: MARBLE })); if (b.detail) b.mat('hedge', '#c8324a').dome(0.36, { y: 1.8, rise: 0.35, segments: 7 }); });
    }
    for (const x of [1, -1]) b.light([x * w * 0.25, 3.8, 0], { color: '#ffd9a0', intensity: 260, range: 24, when: 'night' });
  });
}
