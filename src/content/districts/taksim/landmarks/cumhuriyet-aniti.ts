import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { BRONZE, figure, type FigureOptions } from './parts/bronze.ts';
import { flowerBed } from './parts/flowers.ts';

/**
 * Republic Monument (Pietro Canonica, 1928), 11 m high: a block of rose-coloured stone with an arch on each broad side and bronze groups before it.
 * Origin: middle of the block. -Z = the side of the Republic, towards İstiklal; +Z = the side of the War of Independence.
 */
const ROSE = '#c29783', GREEN = '#5e6f63', PALE = '#cbb7a6';
const W = 5.8, D = 4.2, FLOOR = 0.6, FOOT = 2.3, TOP = 9.3;

type Person = readonly [x: number, z: number, y: number, turn: number, size: number, look: FigureOptions];
const REPUBLIC: readonly Person[] = [
  [0, -0.95, 0.35, 0, 1.42, { right: 'chest', left: 'down' }],
  [-0.95, -0.7, 0.1, 0.18, 1.28, { dress: 'tunic', hat: 'cap', right: 'down', left: 'hip' }],
  [0.95, -0.7, 0.1, -0.18, 1.28, { right: 'down', left: 'chest' }],
  [-1.45, -0.05, 0.25, 0.4, 1.25, { dress: 'tunic', hat: 'cap', right: 'raised', holds: 'flag' }],
  [1.42, 0, 0.25, -0.4, 1.25, { right: 'raised', hat: 'none' }],
  [-0.5, 0.1, 0.7, 0.1, 1.25, { left: 'raised' }],
  [0.5, 0.1, 0.7, -0.1, 1.25, { dress: 'dress', hat: 'scarf', right: 'chest' }],
];
const INDEPENDENCE: readonly Person[] = [
  [0, -0.95, 0.5, 0, 1.42, { dress: 'cape', hat: 'kalpak', right: 'forward', left: 'hip' }],
  [-1.05, -0.75, 0, 0.3, 1.28, { dress: 'tunic', hat: 'kalpak', holds: 'rifle', right: 'forward', kneel: true }],
  [1.05, -0.75, 0, -0.3, 1.28, { dress: 'dress', hat: 'scarf', right: 'chest', left: 'chest' }],
  [-1.42, 0, 0.3, 0.35, 1.25, { dress: 'tunic', hat: 'kalpak', right: 'raised', holds: 'flag' }],
  [1.42, 0, 0.3, -0.35, 1.25, { dress: 'tunic', hat: 'cap', right: 'forward', holds: 'rifle' }],
  [-0.5, 0.1, 0.7, 0, 1.25, { dress: 'tunic', hat: 'cap', left: 'raised' }],
  [0.52, 0.1, 0.7, 0, 1.25, { dress: 'tunic', hat: 'kalpak', right: 'raised' }],
];

function group(b: ModelBuilderApi, people: readonly Person[]): void {
  b.mat('marble', GREEN).box(3.9, FOOT - FLOOR - 0.2, 1.5, { y: FLOOR, z: -D / 2 - 0.7, bevel: 0.05 }).mat('marble', PALE).box(4.1, 0.22, 1.65, { y: FOOT - 0.22, z: -D / 2 - 0.7, bevel: 0.05 });
  b.at(0, FOOT, -D / 2, (c) => {
    c.mat('copper-green', BRONZE).box(3.0, 0.5, 1.1, { z: 0.35, skip: 'b' });
    for (const [x, z, y, turn, s, look] of people) c.at({ x: x * 0.92, y, z: z + 0.1, ry: turn, s }, (d) => figure(d, look));
  });
}

export default {
  build(b) {
    // Round steps, bed of tulips and the chain that keeps the pigeons company.
    b.mat('granite', '#a9a39a').cylinder(8.4, 0.2, { segments: 48 }).cylinder(7.4, 0.4, { segments: 48 }).cylinder(5.2, FLOOR, { segments: 48 });
    b.collideCylinder(8.4, 0.2).collideCylinder(7.4, 0.4).collideCylinder(5.2, FLOOR);
    if (b.lod < 2) b.ring(4, 6.3, (c) => c.at(0, 0.4, 0, (d) => flowerBed(d, 4.4, 1.1, ['#c4232b', '#f1efe9'])), { start: Math.PI / 4 });
    if (b.detail) {
      b.ring(24, 9.3, (c) => c.mat('iron-black').cylinder(0.07, 0.75, { segments: 8 }).sphere(0.1, { y: 0.72, segments: 8 }));
      const post = (i: number): [number, number, number] => [Math.sin((i / 24) * Math.PI * 2) * 9.3, 0.66, -Math.cos((i / 24) * Math.PI * 2) * 9.3];
      b.mat('iron-black');
      for (let i = 0; i < 24; i++) if (i % 6 !== 0) b.cable(post(i), post(i + 1), 0.18, 0.022);
    }

    // The block: socle, two arches back to back with a dark wall between them, cornice, stepped attic.
    b.mat('marble', GREEN).box(W + 0.9, 0.5, D + 0.9, { y: FLOOR, bevel: 0.06 }).mat('marble', ROSE).box(W + 0.4, FOOT - FLOOR - 0.5, D + 0.4, { y: FLOOR + 0.5, bevel: 0.05 });
    b.collideBox(W + 0.9, TOP, D + 0.9).collideBox(4.1, FOOT, 1.8, { z: -D / 2 - 0.8 }).collideBox(4.1, FOOT, 1.8, { z: D / 2 + 0.8 });
    if (b.lod === 2) b.mat('marble', ROSE).box(W, TOP - FOOT, D, { y: FOOT, skip: 'b' });
    else {
      b.mat('marble', GREEN).box(W - 0.3, TOP - FOOT, 1.1, { y: FOOT });
      for (const s of [-1, 1]) b.mat('marble', ROSE).box(1.2, TOP - FOOT, 1.3, { x: s * (W / 2 - 0.6), y: FOOT });
      for (const ry of [0, Math.PI]) b.at({ y: FOOT, ry }, (c) => {
        c.at(0, 0, -D / 2 + 0.75, (d) => d.mat('marble', ROSE).arch(3.3, 5.5, 1.5, { shape: 'round', pier: (W - 3.3) / 2, top: TOP - FOOT - 5.5 }));
        // Archivolt and imposts.
        c.mat('marble', PALE).tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return [Math.cos(a) * 1.78, 3.85 + Math.sin(a) * 1.78, -D / 2 - 0.02] as const; }), 0.12, { segments: 8 });
        for (const s of [-1, 1]) c.box((W - 3.3) / 2 + 0.06, 0.26, 0.2, { x: s * (3.3 / 2 + (W - 3.3) / 4), y: 3.7, z: -D / 2 - 0.04, bevel: 0.03 });
      });
      // Narrow sides: a soldier with a banner under a medallion, and a small drinking basin.
      for (const s of [-1, 1]) b.at({ ry: s * -Math.PI / 2, y: FOOT }, (c) => {
        const face = -W / 2;
        c.mat('marble', GREEN).box(1.9, 3.9, 0.14, { y: 0.3, z: face - 0.05 }).mat('marble', PALE).box(2.2, 0.24, 0.3, { y: 4.2, z: face - 0.12, bevel: 0.03 });
        c.at({ y: 5.3, z: face - 0.02, rx: -Math.PI / 2 }, (d) => d.mat('marble', PALE).cylinder(0.72, 0.12, { segments: 24 }).mat('copper-green', BRONZE).cylinder(0.56, 0.2, { segments: 24 }));
        c.mat('marble', ROSE).box(1.1, 1.4, 1.1, { y: -FOOT + FLOOR + 0.5, z: face - 0.5, bevel: 0.04 });
        c.at({ y: 0, z: face - 0.55, s: 1.32 }, (d) => figure(d, { dress: 'tunic', hat: s < 0 ? 'cap' : 'kalpak', right: 'forward', left: 'hip', holds: 'flag' }));
        c.mat('marble', PALE).lathe([[0.35, 0], [0.4, 0.35], [0.85, 0.55], [0.9, 0.7], [0.74, 0.7], [0.6, 0.52], [0, 0.5]], { y: -FOOT + FLOOR, z: face - 1.75, segments: 20 });
      });
      b.at(0, 0, 0, () => group(b, REPUBLIC));
      b.at({ ry: Math.PI }, () => group(b, INDEPENDENCE));
    }
    b.mat('marble', PALE).box(W + 0.35, 0.22, D + 0.35, { y: TOP, bevel: 0.05 }).box(W + 0.75, 0.3, D + 0.75, { y: TOP + 0.22, bevel: 0.08 });
    b.mat('marble', ROSE).box(W + 0.1, 0.62, D + 0.1, { y: TOP + 0.52, bevel: 0.04 }).box(W - 1, 0.56, D - 1, { y: TOP + 1.14, bevel: 0.05 });
    if (b.lod < 2) for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.sign(ry ? '1923' : 'CUMHURİYET', 2.6, 0.42, { y: TOP + 0.62, z: -D / 2 - 0.07, background: '#c29783', color: '#4c3527', font: 'serif', glow: 0 }));
    for (const [x, z] of [[0, -7.2], [0, 7.2], [-7.2, 0], [7.2, 0]] as const) b.light([x, 0.7, z], { color: '#ffd9a6', intensity: 120, range: 13, when: 'night' });
    b.anchor('photo.1', [0, 0, -12], Math.PI).anchor('photo.2', [3, 0, 12], 0).anchor('sit.1', [3.6, 0.4, -6.9], 0).anchor('sit.2', [-3.6, 0.4, -6.9], 0).anchor('sit.3', [-3.6, 0.4, 6.9], Math.PI);
  },
} satisfies LandmarkBuilder;
