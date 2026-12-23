import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { trafficCone } from './barriers.ts';
import { roadSignBoard } from './signs.ts';
import { far, pick, rod } from './shapes.ts';

const RED = '#b8161d', WHITE = '#f2f2ee', YELLOW = '#e3ae1b';

/** Hoarding about a building site along x: `sheet` corrugated panels, `mesh` steel fence on concrete feet, `board` red and white planks. */
export function siteFence(b: ModelBuilderApi, o: { w?: number; kind?: 'sheet' | 'mesh' | 'board'; color?: string; text?: string } = {}): void {
  const { kind = 'sheet', w = kind === 'board' ? 2 : 3, color = '#3d6b8a', text = '' } = o, h = kind === 'board' ? 1 : 2;
  b.collideBox(w, h, kind === 'board' ? 0.3 : 0.12);
  if (kind === 'sheet') {
    b.mat('corrugated', color).box(w, h - 0.05, 0.04, { y: 0.05 });
    if (b.lod) return;
    b.mat('rust').mirrorX((c) => c.box(0.06, h + 0.05, 0.06, { x: w / 2 - 0.03, z: 0.05, skip: 'b' })).box(w, 0.05, 0.04, { y: 0.5, z: 0.04 }).box(w, 0.05, 0.04, { y: 1.6, z: 0.04 });
    for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) rod(b, [[x, 1.5, 0.06], [x, 0.02, 0.8]], 0.025, 4);
    if (text) b.sign(text, w * 0.7, 0.36, { y: 1.2, z: -0.025, background: color, color: WHITE, glow: 0 });
    return;
  }
  if (kind === 'mesh') {
    b.mat('metal-painted', '#a5abad');
    rod(b, [[w / 2 - 0.03, 0.12, 0], [w / 2 - 0.03, h, 0], [-w / 2 + 0.03, h, 0], [-w / 2 + 0.03, 0.12, 0], [w / 2 - 0.03, 0.12, 0]], 0.02);
    b.lattice(w - 0.08, h - 0.16, { y: 0.14, step: [0.11, 0.24], bar: 0.007, depth: 0.007, border: 0 });
    b.mat('concrete').mirrorX((c) => c.box(0.24, 0.14, 0.66, { x: w / 2 - 0.1, bevel: b.detail ? 0.03 : 0 }));
    return;
  }
  b.mat('metal-painted', '#4a4f52');
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25]) { b.box(0.05, h, 0.05, { x, z: 0.03, skip: 'b' }); b.box(0.06, 0.04, 0.6, { x }); }
  for (const y of [0.78, 0.38]) b.repeat(b.detail ? 8 : 2, [w / (b.detail ? 8 : 2), 0, 0], (c, i) => { const n = b.detail ? 8 : 2; c.mat('wood-painted', i % 2 ? RED : WHITE).box(w / n, 0.18, 0.025, { x: -w / 2 + w / n / 2, y }); });
}

/** Amber lamp on a barrier or on the ground at road works; it always burns. */
export function worksLamp(b: ModelBuilderApi, o: { y?: number } = {}): void {
  const { y = 0 } = o;
  if (b.lod === 2) return;
  b.mat('plastic', YELLOW).box(0.17, 0.17, 0.09, { y, bevel: b.detail ? 0.012 : 0 }).mat('led-amber').at({ y: y + 0.24 }, (c) => c.at({ rx: Math.PI / 2 }, (d) => d.cylinder(0.075, 0.06, { y: -0.03, segments: b.detail ? 14 : 6 })));
  b.light([0, y + 0.26, -0.2], { color: '#ff9a1c', intensity: 9, range: 4, when: 'night' });
}

/** Heap of dug-out earth with broken paving stones. */
export function rubbleHeap(b: ModelBuilderApi, o: { r?: number; h?: number; mat?: string; stones?: boolean } = {}): void {
  const { r = 1.1, h = 0.75, mat = 'dirt', stones = true } = o, n = b.lod === 0 ? 13 : b.lod === 1 ? 7 : 5;
  b.collide({ shape: 'cylinder', center: [0, h * 0.3, 0], radius: r * 0.7, halfHeight: h * 0.3 });
  b.mat(mat).warp((x, y, z) => { const k = 1 + 0.16 * Math.sin(Math.atan2(z, x) * 3 + 1) + 0.07 * Math.sin(Math.atan2(z, x) * 7); return [x * k, y * (1 + 0.12 * Math.sin(x * 4)), z * k]; }, (c) => c.lathe([[r, 0], [r * 0.82, h * 0.2], [r * 0.52, h * 0.62], [r * 0.24, h * 0.92], [0, h]], { segments: n, caps: false }), { step: 0.7 });
  if (!b.detail || !stones) return;
  for (let i = 0; i < 16; i++) { const a = b.random(0, 6.28), k = b.random(0.35, 1.1) * r; b.mat(pick(['paving-interlock', 'concrete', 'rubble-wall'], i)).at({ x: k * Math.cos(a), y: Math.max(-0.02, h * (1 - k / r) * 0.72 - 0.03), z: k * Math.sin(a), rx: b.random(-0.5, 0.5), ry: a, rz: b.random(-0.5, 0.5) }, (c) => c.box(b.random(0.1, 0.22), b.random(0.05, 0.1), b.random(0.1, 0.2))); }
}

/** A hole in the road with everything around it: planks, lamps, sign, heap, cones and a pipe. 5 x 3 m. */
export function roadWorks(b: ModelBuilderApi, o: { w?: number; d?: number } = {}): void {
  const { w = 3.4, d = 2 } = o;
  if (b.lod === 2) {
    b.mat('wood-painted', '#d5877f');
    for (const z of [-1, 1]) b.box(w, 0.6, 0.03, { y: 0.38, z: (z * d) / 2 });
    for (const x of [-1, 1]) b.box(0.03, 0.6, d, { y: 0.38, x: x * (w / 2 + 0.15) });
    b.collideBox(w, 1, d);
    return void b.at({ x: -w / 2 - 1.3, z: 0.3 }, (c) => rubbleHeap(c, { r: 0.9, h: 0.7 }));
  }
  b.mat('dirt').box(w - 0.5, 0.015, d - 0.5, { skip: 'b' }).mat('black').box(w - 0.9, 0.018, d - 0.9, { skip: 'b' });
  b.at({ z: -d / 2 }, (c) => { siteFence(c, { kind: 'board', w }); for (const x of [-1, 1]) c.at(x * (w / 2 - 0.25), 0, 0, (e) => worksLamp(e, { y: 1 })); });
  b.at({ z: d / 2, ry: Math.PI }, (c) => siteFence(c, { kind: 'board', w }));
  for (const x of [-1, 1]) b.at({ x: x * (w / 2 + 0.15), ry: (x * -Math.PI) / 2 }, (c) => siteFence(c, { kind: 'board', w: d }));
  b.at({ x: -w / 2 - 1.3, z: 0.3 }, (c) => rubbleHeap(c, { r: 0.9, h: 0.7 }));
  b.mat('plastic', '#d8641c').at({ x: 0, y: 0.12, z: 0, rz: Math.PI / 2, ry: 0.2 }, (c) => c.cylinder(0.11, w - 0.9, { y: -(w - 0.9) / 2, segments: b.detail ? 10 : 5 }));
  for (const x of [-0.8, 0.9]) b.at(x, 0, -d / 2 - 0.7, (c) => trafficCone(c));
  b.at(0, 1.45, -d / 2 - 0.04, (c) => { c.mat('metal-painted', '#4a4f52').box(0.05, 0.9, 0.03, { y: -0.95, z: 0.02 }); roadSignBoard(c, 'works', 0.36); });
}

/** Tubular scaffolding before a facade at z = 0: `bays` of 2.5 m, `floors` of 2 m, planks, braces and a green net. */
export function scaffolding(b: ModelBuilderApi, o: { bays?: number; floors?: number; net?: boolean } = {}): void {
  const { bays = 3, floors = 4, net = true } = o, w = bays * 2.5, h = floors * 2, [front, back] = [-1.25, -0.35];
  b.collideBox(w, 0.06, 0.9, { y: 1.98, z: -0.8 });
  for (let i = 0; i <= bays; i++) b.collideBox(0.08, h, 0.9, { x: -w / 2 + i * 2.5, z: -0.8 });
  if (b.lod === 2) return void b.mat(net ? 'fabric' : 'rust', net ? '#4f7d5e' : undefined).box(w, h, 0.9, { z: -0.8 });
  b.mat('rust', '#8d8378');
  const s = b.detail ? 5 : 3;
  for (let i = 0; i <= bays; i++) for (const z of [front, back]) b.cylinder(0.025, h + 1, { x: -w / 2 + i * 2.5, z, segments: s, caps: false });
  for (let f = 1; f <= floors; f++) {
    for (const z of [front, back]) b.box(w, 0.04, 0.04, { y: f * 2 - 0.04, z });
    if (b.detail) { b.box(w, 0.035, 0.035, { y: f * 2 + 1, z: front }).box(w, 0.035, 0.035, { y: f * 2 + 0.5, z: front }); for (let i = 0; i <= bays; i++) b.box(0.04, 0.04, 0.9, { x: -w / 2 + i * 2.5, y: f * 2 - 0.08, z: -0.8 }); }
    b.mat('wood-weathered').box(w + 0.2, 0.045, 0.8, { y: f * 2, z: -0.8 }).mat('rust', '#8d8378');
  }
  if (b.detail) for (let f = 0; f < floors; f++) { const i = f % bays, x = w / 2 - i * 2.5; rod(b, [[x, f * 2, front - 0.03], [x - 2.5, f * 2 + 2, front - 0.03]], 0.02, 4); b.mat('wood-dark').box(0.3, 0.03, 0.3, { x: -w / 2 + 1.2, y: 0 }).mat('rust', '#8d8378'); }
  if (net) b.mat('fabric', '#5b8f6c').repeat(bays, [2.5, 0, 0], (c, i) => { if ((i + 1) % 3) c.card(2.44, h - 2.1, { x: -w / 2 + 1.25, y: 2.1, z: front - 0.05, wave: c.detail ? 0.05 : 0 }); });
}

/** Steel container, 6 m; `site` turns it into the office of a building site with door and window. */
export function shippingContainer(b: ModelBuilderApi, o: { color?: string; length?: number; site?: boolean; name?: string } = {}): void {
  const { color = '#8a3b2a', length = 6.06, site = false, name = '' } = o, [d, h] = [2.44, 2.59];
  b.collideBox(length, h, d);
  if (far(b, 'metal-painted', color, length, h, d)) return;
  b.mat('corrugated', color).box(length - 0.1, h - 0.2, d - 0.08, { y: 0.12 }).mat('metal-painted', color);
  for (const y of [0, h - 0.12]) for (const z of [-1, 1]) b.box(length, 0.12, 0.1, { y, z: z * (d / 2 - 0.05) });
  for (const x of [-1, 1]) { for (const z of [-1, 1]) b.box(0.12, h, 0.12, { x: x * (length / 2 - 0.06), z: z * (d / 2 - 0.06) }); for (const y of [0, h - 0.12]) b.box(0.1, 0.12, d, { x: x * (length / 2 - 0.05), y }); }
  if (site) {
    b.window(1.4, 0.95, { x: -1.3, y: 1.05, z: -d / 2 + 0.03, panes: [2, 1], frame: 'white', grille: 'vertical' }).door(0.9, 2, { x: 1.4, y: 0.14, z: -d / 2 + 0.03, style: 'panel', leaf: 'metal-painted' });
    b.sign(name || 'ŞANTİYE', 1.5, 0.3, { x: 0.1, y: 2.1, z: -d / 2 - 0.02, background: '#f0c419', color: '#15171a', glow: 0 }).light([1.4, 2.3, -d / 2 - 0.4], { color: '#ffe9c8', intensity: 25, range: 6, when: 'night' });
    return;
  }
  if (!b.detail) return;
  b.at({ x: -length / 2 - 0.005, ry: Math.PI / 2 }, (c) => c.mirrorX((e) => { e.mat('metal-painted', color).box(1.05, h - 0.3, 0.04, { x: 0.54, y: 0.15 }).mat('steel'); for (const x of [0.25, 0.8]) e.cylinder(0.018, h - 0.26, { x, y: 0.13, z: -0.05, segments: 6 }).box(0.16, 0.03, 0.03, { x: x + 0.05, y: 1, z: -0.06 }); }));
  if (name) for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.sign(name, 2.2, 0.6, { x: 1.3, y: 1.6, z: -d / 2 + 0.03, background: color, color: WHITE, font: 'display', glow: 0 }));
}

/** Pile of euro pallets, with sacks or bricks on it if wanted. */
export function palletStack(b: ModelBuilderApi, o: { count?: number; load?: 'none' | 'sacks' | 'bricks' } = {}): void {
  const { count = 3, load = 'none' } = o, h = count * 0.144;
  b.collideBox(1.2, h + (load === 'none' ? 0 : 0.7), 0.8);
  if (far(b, 'wood-light', '#b99a6e', 1.2, h + (load === 'none' ? 0 : 0.6), 0.8)) return;
  for (let i = 0; i < count; i++) b.at({ y: i * 0.144, ry: b.random(-0.05, 0.05), x: b.random(-0.02, 0.02) }, (c) => {
    c.mat('wood-light', i % 2 ? '#b99a6e' : '#a88a60');
    if (!c.detail) return void c.box(1.2, 0.13, 0.8);
    for (const z of [-0.35, 0, 0.35]) c.box(1.2, 0.022, 0.1, { z }).repeat(3, [0.53, 0, 0], (e) => e.box(0.14, 0.078, 0.1, { x: -0.53, y: 0.022, z, skip: 'tb' }));
    c.repeat(6, [0.212, 0, 0], (e) => e.box(0.145, 0.022, 0.8, { x: -0.53, y: 0.122 })).repeat(3, [0.53, 0, 0], (e) => e.box(0.145, 0.022, 0.8, { x: -0.53, y: 0.1 }));
  });
  if (load === 'bricks') b.mat('brick').box(1.05, 0.62, 0.72, { y: h });
  if (load === 'sacks') for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) b.mat('paper', r % 2 ? '#d8d0bc' : '#c9c1ac').box(0.56, 0.13, 0.36, { x: (i % 2 ? 1 : -1) * 0.29, z: (i < 2 ? 1 : -1) * 0.19, y: h + r * 0.125, bevel: b.detail ? 0.04 : 0, ry: b.random(-0.06, 0.06) });
}

/** Orange cement mixer on two wheels. */
export function cementMixer(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#d8641c' } = o, n = b.detail ? 16 : 7;
  b.collideBox(0.8, 1.35, 1.1);
  if (far(b, 'metal-painted', color, 0.7, 1.2, 1)) return;
  b.at({ y: 0.72, z: 0.05, rx: -0.75 }, (c) => c.mat('metal-painted', color).lathe([[0.18, -0.18], [0.34, -0.06], [0.38, 0.12], [0.38, 0.26], [0.2, 0.58], [0.22, 0.62], [0.18, 0.62], [0.17, 0.5]], { segments: n, caps: false }).mat('black').cylinder(0.18, 0.01, { y: 0.5, segments: n }).mat('steel').cylinder(0.18, 0.02, { y: -0.19, segments: n }).cylinder(0.385, 0.04, { y: 0.16, segments: n, caps: false }));
  b.mat('metal-painted', '#3b4045');
  const legs: readonly (readonly Vec3[])[] = [[[0.32, 0.02, -0.35], [0.4, 0.72, 0.05], [0.32, 0.2, 0.45]], [[-0.32, 0.02, -0.35], [-0.4, 0.72, 0.05], [-0.32, 0.2, 0.45]], [[0.4, 0.72, 0.05], [0.3, 0.72, 0.05]], [[-0.4, 0.72, 0.05], [-0.3, 0.72, 0.05]]];
  for (const l of legs) rod(b, l, 0.025);
  for (const x of [-0.36, 0.36]) b.at({ x, y: 0.2, z: 0.45, rz: Math.PI / 2 }, (c) => c.mat('rubber').cylinder(0.2, 0.07, { y: -0.035, segments: n }));
  b.mat('metal-painted', '#3b4045').box(0.7, 0.04, 0.04, { y: 0.2, z: 0.45 });
}

export const WORKS: PropSet = {
  'works-fence': { about: 'corrugated hoarding, 3 m long, 2 m high', build: (b, { seed }) => siteFence(b, { color: pick(['#3d6b8a', '#8b9296', '#4d7a5b'], seed) }), breaksAt: 9, mass: 90, tags: ['works', 'barrier'] },
  'works-fence-mesh': { about: 'steel mesh fence on concrete feet, 3 m', build: (b) => siteFence(b, { kind: 'mesh' }), breaksAt: 5, mass: 45, tags: ['works', 'barrier'] },
  'works-planks': { about: 'red and white planks on feet, 2 m', build: (b) => siteFence(b, { kind: 'board' }), breaksAt: 3, mass: 18, tags: ['works', 'barrier'] },
  'works-lamp': { about: 'amber lamp for road works', build: (b) => worksLamp(b), breaksAt: 1, mass: 3, tags: ['works', 'light'] },
  'works-heap': { about: 'heap of earth and broken paving, 2.2 m', build: (b) => rubbleHeap(b), mass: 1500, tags: ['works'] },
  'works-sand': { about: 'heap of building sand, 2.2 m', build: (b) => rubbleHeap(b, { mat: 'sand', h: 0.85, stones: false }), mass: 1800, tags: ['works'] },
  'road-works': { about: 'hole in the road with planks, lamps, sign, cones and heap, 6 x 3 m', build: (b) => roadWorks(b), tags: ['works', 'road', 'light'] },
  scaffolding: { about: 'scaffolding before a facade at z = 0, 7.5 m wide, 9 m high', build: (b) => scaffolding(b), tags: ['works'] },
  container: { about: 'steel container, 6 x 2.4 x 2.6 m', build: (b, { seed }) => shippingContainer(b, { color: pick(['#8a3b2a', '#2f5d8a', '#4a6b4a', '#b0782a'], seed), name: pick(['MARMARA', 'LODOS', 'KUZEY', 'POYRAZ'], seed) }), mass: 2300, tags: ['works', 'harbour'] },
  'container-site': { about: 'container as a site office', build: (b) => shippingContainer(b, { site: true, color: '#d5d8d6' }), mass: 2600, tags: ['works', 'light'] },
  pallets: { about: 'three euro pallets', build: (b) => palletStack(b), breaksAt: 4, mass: 66, tags: ['works', 'market'] },
  'pallet-cement': { about: 'pallet with cement sacks', build: (b) => palletStack(b, { count: 1, load: 'sacks' }), breaksAt: 9, mass: 850, tags: ['works'] },
  'pallet-bricks': { about: 'pallet with bricks', build: (b) => palletStack(b, { count: 1, load: 'bricks' }), breaksAt: 12, mass: 900, tags: ['works'] },
  'cement-mixer': { about: 'orange cement mixer, 1.35 m', build: (b) => cementMixer(b), breaksAt: 6, mass: 80, tags: ['works'] },
};
