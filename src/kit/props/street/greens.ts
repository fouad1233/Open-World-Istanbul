import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { PropSet } from '../types.ts';
import { ANTHRACITE, PARK_GREEN, pick, rod } from './shapes.ts';

export type Planting = 'flowers' | 'hedge' | 'olive' | 'grass' | 'none';
const BLOOMS = ['#c62f3e', '#e2a02a', '#e8e2ef', '#c65c9a', '#e25b2a'];

/** Plants for a tub of w x d metres; the soil lies at y = 0. */
export function planting(b: ModelBuilderApi, kind: Planting, w: number, d: number, seed = 0): void {
  if (kind === 'none') return;
  if (kind === 'hedge') { b.mat('hedge').box(w * 0.92, 0.5, d * 0.9, { bevel: b.detail ? 0.06 : 0 }); return; }
  if (kind === 'olive') {
    b.mat('bark').cylinder(0.05, 0.9, { top: 0.035, segments: b.detail ? 8 : 4, caps: false });
    // Small cards on a ball about the fork: a clipped crown, not a few big sheets.
    const n = b.detail ? 34 : 7, size = b.detail ? 0.3 : 0.6;
    for (let i = 0; i < n; i++) {
      const v = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - v * v) * 0.3, a = i * 2.4;
      b.mat('leaves', pick(['#7f8f63', '#8d9c74', '#6f8056'], i)).at({ x: r * Math.cos(a), y: 0.98 + v * 0.27, z: r * Math.sin(a), ry: a + b.random(-0.6, 0.6), rx: b.random(-0.7, 0.7) }, (c) => c.card(size, size, { soft: 0.8 }));
    }
    return;
  }
  const n = Math.round((b.detail ? 14 : 4) * Math.min(2.8, Math.max(0.6, w * d * 1.9)));
  b.mat(kind === 'grass' ? 'grass-blades' : 'leaves', kind === 'grass' ? '#8a9a5a' : undefined);
  const spots = Array.from({ length: n }, () => [b.random(-w / 2 + 0.08, w / 2 - 0.08), b.random(-d / 2 + 0.08, d / 2 - 0.08), b.random(0.8, 1.2)] as const);
  const h = kind === 'grass' ? 0.55 : 0.24;
  for (const [x, z, s] of spots) b.card(b.detail ? 0.36 : 0.7, h * s, { x, z, ry: x * 9, cross: b.detail ? 2 : 1, soft: 0.7, ...(kind === 'grass' ? { uv: [0, 0.5, 0.5, 1] as [number, number, number, number] } : {}) });
  if (kind !== 'flowers' || b.lod === 2) return;
  spots.forEach(([x, z, s], i) => {
    b.mat('plastic', pick(BLOOMS, seed + (i % 3 === 0 ? 1 : 0)));
    for (let k = 0; k < (b.detail ? 3 : 1); k++) b.cone(b.detail ? 0.035 : 0.09, 0.03, { x: x + Math.cos(k * 2.1 + i) * 0.1, y: h * s * (0.86 + 0.07 * k), z: z + Math.sin(k * 2.1 + i) * 0.1, segments: b.detail ? 5 : 4 });
  });
}

/** Plant tub of the pedestrian streets: `concrete` box, `round` bowl, `wood` crate, `steel` cube. */
export function plantTub(b: ModelBuilderApi, o: { style?: 'concrete' | 'round' | 'wood' | 'steel'; w?: number; d?: number; h?: number; plants?: Planting; seed?: number } = {}): void {
  const { style = 'concrete', plants = 'flowers', seed = 0 } = o, w = o.w ?? (style === 'round' ? 1.1 : 1.2), d = o.d ?? (style === 'wood' ? 0.6 : style === 'round' ? w : 0.7), h = o.h ?? 0.55;
  if (style === 'round') {
    b.collideCylinder(w / 2, h);
    b.mat('concrete', '#c8c3b7').lathe([[w * 0.3, 0], [w * 0.32, 0.05], [w * 0.46, h * 0.6], [w * 0.5, h * 0.9], [w * 0.5, h], [w * 0.44, h], [w * 0.42, h - 0.08]], { segments: b.lod === 0 ? 20 : 8, caps: false });
    b.mat('dirt').cylinder(w * 0.43, 0.01, { y: h - 0.07, segments: b.detail ? 14 : 8 });
  } else {
    b.collideBox(w, h, d);
    const [mat, color] = ({ concrete: ['concrete', '#c8c3b7'], wood: ['wood-dark', '#8f6239'], steel: ['metal-painted', ANTHRACITE] } as const)[style];
    b.mat(mat, color);
    const t = 0.05;
    for (const z of [-1, 1]) b.box(w, h, t, { z: z * (d / 2 - t / 2), skip: 'b', bevel: b.detail && style !== 'wood' ? 0.008 : 0 });
    for (const x of [-1, 1]) b.box(t, h, d - t * 2, { x: x * (w / 2 - t / 2), skip: 'b' });
    if (style === 'wood' && b.detail) { b.mat('metal-painted', ANTHRACITE); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.06, h + 0.02, 0.06, { x: x * (w / 2 - 0.02), z: z * (d / 2 - 0.02), skip: 'b' }); for (const y of [0.18, 0.36]) b.mat('black').box(w - 0.1, 0.008, d + 0.004, { y, skip: 'tblr' }); }
    b.mat('dirt').box(w - 0.08, 0.02, d - 0.08, { y: h - 0.08, skip: 'b' });
  }
  b.at(0, h - 0.06, 0, (c) => planting(c, plants, w * (style === 'round' ? 0.72 : 0.92), d * (style === 'round' ? 0.72 : 0.88), seed));
}

/** Iron grate about a street tree, 1.4 m square with a round hole. */
export function treeGrate(b: ModelBuilderApi, o: { w?: number } = {}): void {
  const { w = 1.4 } = o;
  if (b.lod === 2) return;
  b.mat('dirt').box(w, 0.006, w, { skip: 'b' }).mat('iron-black', '#3a3c3a');
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.at({ ry }, (c) => {
    c.box(w, 0.025, 0.06, { z: -w / 2 + 0.03, skip: 'b' });
    if (!c.detail) return void c.box(w * 0.9, 0.018, 0.3, { z: -w / 2 + 0.2, skip: 'b' });
    // Bars run towards the trunk and end on the ring.
    for (let i = -4; i <= 4; i++) { const x = (i * w) / 10.5, inner = Math.sqrt(Math.max(0, 0.3 ** 2 - Math.min(0.28, Math.abs(x)) ** 2)), near = Math.max(inner, Math.abs(x)), length = w / 2 - 0.05 - near; if (length > 0.04) c.box(0.035, 0.02, length, { x, z: -(near + length / 2), skip: 'b' }); }
  });
  b.torus(0.3, 0.018, { y: 0.006, segments: b.detail ? 20 : 8 });
}

/** Three wooden stakes with a belt that hold a young tree. */
export function treeStakes(b: ModelBuilderApi, o: { h?: number } = {}): void {
  const { h = 1.9 } = o;
  b.collideCylinder(0.3, 1.2);
  if (b.lod === 2) return void b.mat('wood-light').box(0.6, h, 0.05, { skip: 'b' });
  b.ring(3, 0.36, (c) => c.at({ rx: 0.05 }, (d) => d.mat('wood-light').cylinder(0.032, h, { segments: b.detail ? 7 : 4, top: 0.028 })));
  b.mat('wood-light').ring(3, 0.17, (c) => c.box(0.52, 0.06, 0.02, { y: h * 0.8 }), { start: Math.PI / 3 });
  if (b.detail) b.mat('rubber').ring(3, 0, (c) => c.box(0.012, 0.04, 0.26, { y: h * 0.86, z: -0.18 }));
}

/** Low hoop fence about flower beds and lawns, along x. */
export function lawnHoops(b: ModelBuilderApi, o: { w?: number; h?: number; color?: string } = {}): void {
  const { w = 2, h = 0.38, color = PARK_GREEN } = o, n = Math.round(w / 0.4);
  if (b.lod === 2) return void b.mat('metal-painted', color).box(w, 0.03, 0.02, { y: h * 0.8 });
  b.collideBox(w, h, 0.05).mat('metal-painted', color);
  const arc: Vec2[] = Array.from({ length: b.detail ? 7 : 3 }, (_, i) => { const a = (i / (b.detail ? 6 : 2)) * Math.PI; return [0.25 * Math.cos(a), h - 0.2 + 0.2 * Math.sin(a)]; });
  b.repeat(n, [w / n, 0, 0], (c) => c.at(-w / 2 + w / n / 2, 0, 0, (d) => rod(d, [[0.25, 0, 0], ...arc.map(([x, y]) => [x, y, 0] as const), [-0.25, 0, 0]], 0.01, 4)));
}

/** Flower bed with a stone kerb, round or square. */
export function flowerBed(b: ModelBuilderApi, o: { w?: number; d?: number; plants?: Planting; seed?: number } = {}): void {
  const { w = 2.4, d = 1.2, plants = 'flowers', seed = 0 } = o;
  b.collideBox(w, 0.2, d).mat('kerb');
  for (const z of [-1, 1]) b.box(w, 0.18, 0.1, { z: z * (d / 2 - 0.05), skip: 'b', bevel: b.detail ? 0.012 : 0 });
  for (const x of [-1, 1]) b.box(0.1, 0.18, d - 0.2, { x: x * (w / 2 - 0.05), skip: 'b' });
  b.mat('dirt').box(w - 0.2, 0.1, d - 0.2, { skip: 'b' }).at(0, 0.1, 0, (c) => planting(c, plants, w - 0.25, d - 0.25, seed));
}

export const GREENS: PropSet = {
  'tub-concrete': { about: 'concrete plant tub with flowers, 1.2 m', build: (b, { seed }) => plantTub(b, { seed }), breaksAt: 12, mass: 420, tags: ['plant'] },
  'tub-round': { about: 'round concrete bowl with flowers, 1.1 m', build: (b, { seed }) => plantTub(b, { style: 'round', seed }), breaksAt: 12, mass: 380, tags: ['plant', 'square'] },
  'tub-wood': { about: 'wooden plant crate with a hedge, 1.2 m', build: (b) => plantTub(b, { style: 'wood', plants: 'hedge' }), breaksAt: 8, mass: 150, tags: ['plant', 'cafe'] },
  'tub-olive': { about: 'steel cube with a small olive tree, 0.7 m', build: (b) => plantTub(b, { style: 'steel', w: 0.7, d: 0.7, h: 0.65, plants: 'olive' }), breaksAt: 9, mass: 200, tags: ['plant', 'cafe'] },
  'tree-grate': { about: 'iron grate about a street tree, 1.4 m', build: (b) => treeGrate(b), tags: ['ground', 'plant'] },
  'tree-stakes': { about: 'three stakes for a young tree, 1.9 m', build: (b) => treeStakes(b), breaksAt: 5, mass: 15, tags: ['plant'] },
  'lawn-hoops': { about: 'low hoop fence, 2 m', build: (b) => lawnHoops(b), breaksAt: 4, mass: 8, tags: ['railing', 'park'] },
  'flower-bed': { about: 'flower bed with a stone kerb, 2.4 x 1.2 m', build: (b, { seed }) => flowerBed(b, { seed }), tags: ['plant', 'park'] },
};
