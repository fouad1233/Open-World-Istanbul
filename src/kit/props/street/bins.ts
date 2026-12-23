import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { pictogram } from './pictograms.ts';
import { ANTHRACITE, GALVANISED, PARK_GREEN, disc, far, leg, pick, rod } from './shapes.ts';

/** Round litter bin on a post, tipped sideways to empty; the most common one in the city. */
export function litterBin(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = PARK_GREEN } = o, n = b.detail ? 14 : 6;
  b.collideCylinder(0.2, 0.95);
  if (far(b, 'metal-painted', color, 0.36, 0.95, 0.36)) return;
  b.mat('metal-painted', ANTHRACITE);
  for (const x of [-0.23, 0.23]) b.box(0.035, 0.95, 0.035, { x, skip: 'b' });
  if (b.detail) b.box(0.5, 0.035, 0.035, { y: 0.95 }).box(0.54, 0.012, 0.12);
  b.mat('metal-painted', color).lathe([[0.15, 0.24], [0.19, 0.82], [0.2, 0.83], [0.2, 0.86], [0.17, 0.86]], { segments: n, caps: false });
  b.mat('black').at({ y: 0.84 }, (c) => c.cylinder(0.175, 0.004, { segments: n })).at({ y: 0.25, rx: Math.PI }, (c) => c.cylinder(0.15, 0.004, { segments: n }));
  if (b.detail) { b.mat('metal-painted', color).ring(14, 0.176, (c) => c.box(0.014, 0.46, 0.012, { y: 0.3, skip: 'tb' })); b.mat('white').at({ z: -0.188, y: 0.62, rx: -0.07 }, (c) => pictogram(c, 'digger', 0.12)); }
}

/** Square litter bin with a roof and an ashtray on top, steel and wood. */
export function squareBin(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#8f6239' } = o;
  b.collideBox(0.42, 1.05, 0.42);
  if (far(b, 'metal-painted', ANTHRACITE, 0.42, 1.05, 0.42)) return;
  b.mat('metal-painted', ANTHRACITE).box(0.36, 0.7, 0.36, { y: 0.06 });
  for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) b.box(0.035, 1, 0.035, { x, z, skip: 'b' });
  b.box(0.48, 0.035, 0.48, { y: 1, bevel: b.detail ? 0.008 : 0 });
  b.mat('black').box(0.35, 0.01, 0.35, { y: 0.755, skip: 'b' });
  b.mat('wood-dark', color);
  if (!b.detail) return void b.box(0.4, 0.66, 0.4, { y: 0.07, skip: 'tb' });
  b.ring(4, 0.19, (c) => c.repeat(4, [0.092, 0, 0], (d) => d.box(0.08, 0.68, 0.018, { x: -0.138, y: 0.07 })));
  b.mat('steel').cylinder(0.07, 0.015, { y: 1.035, segments: 10 }).mat('sand').cylinder(0.058, 0.004, { y: 1.05, segments: 10 });
}

/** Household waste container of galvanised steel with a round lid on four wheels, 1100 litres. */
export function wasteContainer(b: ModelBuilderApi, o: { color?: string; open?: number; full?: boolean; label?: string } = {}): void {
  const { color = GALVANISED, open = 0, full = false, label = 'ÇÖP' } = o;
  b.collideBox(1.36, 1.3, 1);
  if (far(b, 'metal-painted', color, 1.3, 1.35, 1)) return;
  b.mat('metal-painted', color).box(1.12, 0.86, 0.78, { y: 0.2, taper: [1.12, 1.2] });
  if (b.detail) {
    b.box(1.34, 0.05, 1.0, { y: 1.04, skip: '' });
    for (const z of [-1, 1]) b.at({ z: z * 0.42, y: 0.24, rx: z * 0.09 }, (c) => c.repeat(4, [0.3, 0, 0], (d) => d.box(0.04, 0.78, 0.03, { x: -0.45 })));
    b.mat('steel').mirrorX((c) => c.cylinder(0.022, 0.12, { x: 0.7, y: 0.92, segments: 6 })).mirrorX((c) => rod(c, [[0.64, 0.8, -0.25], [0.72, 0.8, -0.25], [0.72, 0.8, 0.25], [0.64, 0.8, 0.25]], 0.014));
    b.mat('rubber').mirrorX((c) => { for (const z of [-0.3, 0.3]) c.at({ x: 0.43, y: 0.09, z, rz: Math.PI / 2 }, (d) => d.cylinder(0.09, 0.045, { y: -0.02, segments: 10 })); });
    b.mat('steel').mirrorX((c) => { for (const z of [-0.3, 0.3]) c.box(0.03, 0.12, 0.07, { x: 0.39, y: 0.09, z }); });
  }
  if (full) heapOfBags(b, 7);
  // Lid: a quarter barrel that turns back about the rear edge.
  const n = b.detail ? 8 : 4, arc: Vec2[] = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [0.5 * Math.cos(a), 0.3 * Math.sin(a)]; });
  b.mat('metal-painted', color).at({ y: 1.08, z: 0.5, rx: open }, (c) => c.at({ z: -0.5, ry: Math.PI / 2 }, (d) => d.loft([{ z: -0.67, outline: arc }, { z: 0.67, outline: arc }], { smooth: true })));
  if (label) b.at({ y: 0.55, z: -0.468, rx: -0.09 }, (c) => c.sign(label, 0.5, 0.17, { background: color, color: '#1f3d2f', glow: 0 }));
}

/** Tied rubbish bags on the ground or on a rim at 1 m. */
export function heapOfBags(b: ModelBuilderApi, n = 5, y = 0.98): void {
  if (b.lod === 2) return;
  for (let i = 0; i < n; i++) {
    const r = b.random(0.16, 0.25), t = i / n;
    b.mat('plastic', pick(['#17181a', '#1d2a3a', '#20221f', '#c9c6bb', '#2b4a7a'], Math.floor(b.random(0, 5))));
    b.at({ x: (t - 0.5) * 0.95 + b.random(-0.05, 0.05), y: y - r * 0.3, z: b.random(-0.22, 0.22), ry: b.random(0, 6), rz: b.random(-0.3, 0.3) }, (c) => c.lathe([[0, 0], [r * 0.8, r * 0.1], [r, r * 0.6], [r * 0.7, r * 1.2], [r * 0.15, r * 1.45], [r * 0.3, r * 1.7]], { segments: c.detail ? 7 : 5, caps: false }));
  }
}

/** Lids of underground containers: steel columns with a drum flap on a plate, as in the old quarters. */
export function undergroundBins(b: ModelBuilderApi, o: { count?: number; colors?: readonly string[] } = {}): void {
  const { count = 3, colors = ['#7d8488', '#1f5f9e', '#2c7a4b'] } = o, step = 1.35, names = ['ÇÖP', 'KAĞIT', 'CAM'];
  if (b.lod === 2) return void b.mat('steel').repeat(count, [-step, 0, 0], (c) => c.box(0.6, 1.1, 0.6, { x: ((count - 1) * step) / 2 }));
  b.mat('metal-plate').box(count * step + 0.1, 0.03, 1.5, { skip: 'b' });
  b.repeat(count, [-step, 0, 0], (r, i) => r.at(((count - 1) * step) / 2, 0.03, 0, (c) => {
    const color = colors[i % colors.length]!;
    c.collideBox(0.62, 1.15, 0.62, { y: -0.03 });
    c.mat('steel').box(1.24, 0.012, 1.38, { skip: 'b' });
    c.mat('metal-painted', color).box(0.6, 0.72, 0.6, { bevel: c.detail ? 0.03 : 0 });
    c.mat('steel').at({ x: -0.3, y: 0.74, rz: -Math.PI / 2 }, (d) => d.cylinder(0.29, 0.6, { segments: c.detail ? 16 : 8 }));
    if (!c.detail) return;
    c.mat('black').box(0.44, 0.16, 0.02, { y: 0.79, z: -0.27 }).mat('chrome').box(0.3, 0.02, 0.04, { y: 0.83, z: -0.3 });
    c.sign(names[i % names.length]!, 0.42, 0.14, { y: 0.32, z: -0.303, background: color, color: '#ffffff', glow: 0 });
  }));
}

/** Bell-shaped or boxed recycling bin: blue paper, green glass, yellow plastic. */
export function recyclingBin(b: ModelBuilderApi, o: { kind?: 'paper' | 'glass' | 'plastic' } = {}): void {
  const { kind = 'glass' } = o, [color, text] = ({ paper: ['#1f5f9e', 'KAĞIT'], glass: ['#2c7a4b', 'CAM'], plastic: ['#d8a51c', 'PLASTİK'] } as const)[kind];
  if (kind === 'glass') {
    b.collideCylinder(0.62, 1.5);
    if (far(b, 'plastic', color, 1.1, 1.5, 1.1)) return;
    const n = b.detail ? 20 : 8;
    b.mat('plastic', color).lathe([[0.62, 0.04], [0.64, 0.1], [0.62, 0.5], [0.55, 1.1], [0.4, 1.42], [0.2, 1.55], [0, 1.58]], { segments: n, caps: false }).mat('black').cylinder(0.6, 0.05, { segments: n });
    if (!b.detail) return;
    b.mat('rubber');
    for (const ry of [-0.6, 0.6, Math.PI]) b.at({ ry }, (c) => c.at({ y: 1.18, z: -0.53, rx: 0.42 }, (d) => disc(d, 0, 0, 0.1, 0, 12)));
    b.mat('steel').at({ y: 1.56, rx: Math.PI / 2 }, (c) => c.torus(0.07, 0.014, { segments: 10, y: -0.014 }));
    b.sign(text, 0.5, 0.2, { y: 0.62, z: -0.632, background: color, color: '#ffffff', glow: 0 });
    return;
  }
  b.collideBox(1.2, 1.35, 0.8);
  if (far(b, 'plastic', color, 1.2, 1.35, 0.8)) return;
  b.mat('plastic', color).box(1.16, 1.12, 0.74, { y: 0.1, taper: [1.03, 1.05], bevel: b.detail ? 0.03 : 0 });
  b.at(0, 1.22, 0, (c) => c.roof('gable', 1.2, 0.78, 0.14, { thickness: 0.02, overhang: 0.03 }));
  if (!b.detail) return;
  b.mat('black').box(0.6, 0.14, 0.01, { y: 1.0, z: -0.392 }).box(1.0, 0.1, 0.6);
  b.mat('white');
  b.at({ y: 0.68, z: -0.388, rx: -0.03 }, (c) => pictogram(c, 'recycle', 0.36));
  b.sign(text, 0.7, 0.16, { y: 0.26, z: -0.386, background: color, color: '#ffffff', glow: 0 });
}

/** Cage of wire mesh for plastic bottles, as at schools and beaches. */
export function bottleCage(b: ModelBuilderApi): void {
  b.collideBox(1, 1.5, 0.7);
  if (far(b, 'metal-painted', '#2d6fa8', 1, 1.5, 0.7)) return;
  b.mat('metal-painted', '#2d6fa8');
  for (const x of [-0.5, 0.5]) for (const z of [-0.35, 0.35]) leg(b, x, z, 1.5, 0.04);
  for (const y of [0.1, 1.46]) { b.box(1, 0.04, 0.04, { y, z: -0.35 }).box(1, 0.04, 0.04, { y, z: 0.35 }).box(0.04, 0.04, 0.7, { y, x: -0.5 }).box(0.04, 0.04, 0.7, { y, x: 0.5 }); }
  if (b.detail) { b.lattice(0.96, 1.32, { y: 0.14, z: -0.35, step: 0.14, bar: 0.008, depth: 0.008, border: 0 }).lattice(0.96, 1.32, { y: 0.14, z: 0.35, step: 0.14, bar: 0.008, depth: 0.008, border: 0 }); for (const x of [-0.5, 0.5]) b.lattice(0.66, 1.32, { x, y: 0.14, ry: Math.PI / 2, step: 0.14, bar: 0.008, depth: 0.008, border: 0 }); }
  b.box(0.98, 0.02, 0.68, { y: 0.1 });
  b.mat('glass', '#b9d8e8').box(0.86, 0.62, 0.56, { y: 0.12, bevel: 0.1 });
  b.sign('MAVİ KAPAK\nBİR HAYAT', 0.8, 0.26, { y: 1.12, z: -0.374, background: '#2d6fa8', color: '#ffffff', glow: 0 });
}

const BIN: NonNullable<PropDef['spots']> = [{ position: [0, 0, -0.65], yaw: Math.PI, pose: 'throw', kind: 'bin' }];

export const BINS: PropSet = {
  'bin-litter': { about: 'round litter bin between two posts, 1 m', build: (b, { seed }) => litterBin(b, { color: pick([PARK_GREEN, PARK_GREEN, '#4a5055', '#1f4f7d'], seed) }), spots: BIN, breaksAt: 5, mass: 25, tags: ['bin'] },
  'bin-square': { about: 'square litter bin with roof and wooden slats, 1.05 m', build: (b) => squareBin(b), spots: BIN, breaksAt: 6, mass: 45, tags: ['bin', 'park'] },
  'waste-container': { about: 'household waste container on wheels, 1100 litres', build: (b, { seed }) => wasteContainer(b, { open: seed % 3 === 1 ? 1.5 : 0, full: seed % 3 === 1 }), spots: [{ position: [0, 0, -0.95], yaw: Math.PI, pose: 'throw', kind: 'bin' }], breaksAt: 4, mass: 130, tags: ['bin'] },
  'underground-bins': { about: 'three lids of underground containers on a steel plate, 4.1 m', build: (b) => undergroundBins(b), spots: [-1.35, 0, 1.35].map((x) => ({ position: [x, 0, -0.85] as const, yaw: Math.PI, pose: 'throw' as const, kind: 'bin' })), tags: ['bin'] },
  'recycling-glass': { about: 'green bell for glass, 1.6 m', build: (b) => recyclingBin(b, { kind: 'glass' }), spots: [{ position: [0, 0, -1], yaw: Math.PI, pose: 'throw', kind: 'bin' }], breaksAt: 7, mass: 90, tags: ['bin', 'recycling'] },
  'recycling-paper': { about: 'blue bin for paper, 1.35 m', build: (b) => recyclingBin(b, { kind: 'paper' }), spots: [{ position: [0, 0, -0.8], yaw: Math.PI, pose: 'throw', kind: 'bin' }], breaksAt: 6, mass: 70, tags: ['bin', 'recycling'] },
  'recycling-plastic': { about: 'yellow bin for plastic, 1.35 m', build: (b) => recyclingBin(b, { kind: 'plastic' }), spots: [{ position: [0, 0, -0.8], yaw: Math.PI, pose: 'throw', kind: 'bin' }], breaksAt: 6, mass: 70, tags: ['bin', 'recycling'] },
  'bottle-cage': { about: 'wire cage that collects plastic bottle caps, 1.5 m', build: (b) => bottleCage(b), spots: BIN, breaksAt: 6, mass: 50, tags: ['bin', 'recycling'] },
  'rubbish-bags': { about: 'heap of tied rubbish bags', build: (b) => { b.collideBox(1, 0.35, 0.6); heapOfBags(b, 6, 0.06); if (b.lod === 2) b.mat('black').box(0.9, 0.25, 0.4); }, breaksAt: 2, mass: 20, tags: ['litter'] },
};
