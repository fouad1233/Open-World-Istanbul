/** Catalogue of `@kit/props/furniture`. The default export draws every prop in rows, the named ones furnish one room each. */
import type { ModelBuilderApi } from '@contracts';
import { buildModel } from '../../src/kit/model/index.ts';
import { drawProp } from '../../src/kit/props/index.ts';
import { furniture } from '../../src/kit/props/furniture/index.ts';

type B = ModelBuilderApi;
/** `[id, x, z, turn in quarter turns, y, seed]`; the room is open to -Z, its back wall is at z = 0. */
type Placed = readonly [id: string, x: number, z: number, quarter?: number, y?: number, seed?: number];

/** Room box open to the front, one lamp, furniture at its places. */
function room(b: B, w: number, d: number, wall: string, floor: readonly [string, string?], list: readonly Placed[], o: { h?: number; lamp?: number; dado?: readonly [string, string?, number?] } = {}): void {
  const { h = 2.7, lamp = 5, dado } = o;
  b.mat(floor[0], floor[1]).box(w, 0.1, d, { y: -0.1, z: -d / 2 });
  b.mat('plaster', wall).box(w + 0.4, h, 0.2, { z: 0.1 });
  for (const s of [-1, 1]) b.box(0.2, h, d, { x: s * (w / 2 + 0.1), z: -d / 2 });
  b.mat('stucco-white').box(w + 0.4, 0.1, d, { y: h, z: -d / 2 });
  if (dado) {
    const [mat, tint, dh = 1.2] = dado;
    b.mat(mat, tint).box(w, dh, 0.02, { z: -0.01 });
    for (const s of [-1, 1]) b.box(0.02, dh, d, { x: s * (w / 2 - 0.01), z: -d / 2 });
  }
  for (const [id, x, z, quarter = 0, y = 0, seed = 0] of list) drawProp(b, id, { x, y, z, ry: (quarter * Math.PI) / 2 }, seed);
  b.mat('led-white', '#fff0d0').sphere(0.09, { y: h - 0.36, z: -d / 2 }).mat('black').cylinder(0.008, 0.2, { y: h - 0.2, z: -d / 2 });
  b.light([0, h - 0.45, -d / 2], { color: '#ffdcae', intensity: lamp, range: 9, when: 'always' });
}

export const kitchen = (b: B): void => room(b, 4.2, 3.6, '#e6dcc2', ['terrazzo', '#cfc4b0'], [
  ['fridge', 1.78, -0.33], ['kitchen-drawers', 1.22, -0.3], ['kitchen-sink', 0.46, -0.3], ['cooker', -0.36, -0.3], ['kitchen-counter', -1.07, -0.3], ['dishwasher', -1.78, -0.3],
  ['extractor-hood', -0.36, -0.31, 0, 1.55], ['wall-cabinet', 0.35, -0.17, 0, 1.45], ['wall-cabinet-glass', -1.08, -0.17, 0, 1.45], ['kitchen-shelf', 1.25, -0.11, 0, 1.6],
  ['double-teapot', -0.5, -0.43, 0, 0.92], ['cooking-pot', -0.22, -0.17, 0, 0.92], ['bread-box', -1.75, -0.25, 0, 0.88], ['spice-rack', -1.3, -0.1, 0, 0.88], ['knife-block', -0.85, -0.18, 0, 0.88], ['toaster', -1.05, -0.4, 0, 0.88],
  ['kettle', 1.32, -0.2, 0, 0.88], ['plate-rack', 0.72, -0.3, 0, 0.9], ['oil-and-salt', 1.12, -0.2, 0, 0.88], ['pan-rail', 0.35, 0, 0, 0.8], ['microwave', -1.78, -0.2, 0, 1.45],
  ['kitchen-table', 0, -1.95], ['kitchen-chair', -0.35, -2.55, 2], ['kitchen-chair', 0.95, -1.95, -1], ['kitchen-chair', -1.0, -1.8, 1], ['pedal-bin', -1.85, -0.85], ['kitchen-island', 1.7, -2.3, 1],
], { dado: ['tile-white', '#e8efe9', 1.45] });

/** All props in lines of about 12 m, low ones in front: one picture shows the whole kit. */
export default function catalogue(b: B): void {
  const all = Object.entries(furniture).map(([id, def], seed) => ({ id, def, seed, ...buildModel((c) => def.build(c, { seed }), { lod: 1 }).bounds }));
  all.sort((p, q) => p.max[1] - q.max[1]);
  let x = 0, z = 0, line: typeof all = [];
  const flush = (): void => {
    let at = x / 2;
    z += Math.max(...line.map((p) => -p.min[2]));
    for (const p of line) { b.at(at - p.max[0], Math.max(0, -p.min[1]), z, (c) => p.def.build(c, { seed: p.seed })); at -= p.max[0] - p.min[0] + 0.25; }
    z += Math.max(...line.map((p) => p.max[2])) + 0.4;
    x = 0; line = [];
  };
  for (const p of all) { line.push(p); x += p.max[0] - p.min[0] + 0.25; if (x > 16) flush(); }
  if (line.length) flush();
}

export const living = (b: B): void => room(b, 5.2, 4.2, '#dccfb0', ['parquet'], [
  ['wall-unit', 0.9, -0.23], ['television', 0.9, -0.25, 0, 0.6], ['wood-stove', -1.6, -0.3], ['pendulum-clock', -0.95, -0.01, 0, 1.45], ['evil-eye', -0.75, 0, 0, 1.3],
  ['carpet-medallion', 0, -2.2], ['doily-table', 0.1, -2.1], ['sofa-carved', 2.14, -2.2, 1], ['armchair-carved', -1.9, -1.6, -1], ['wing-chair', -1.85, -2.75, -1, 0, 1],
  ['floor-lamp', 2.3, -0.75], ['house-plant', -2.3, -0.45], ['framed-picture', 2.6, -2.2, 1, 1.4], ['framed-picture', -2.6, -2.1, -1, 1.4, 1], ['pouffe', 0.7, -3.1], ['old-radio', 1.96, -0.25, 0, 2.12],
  ['ornaments', -0.18, -0.25, 0, 2.12],
]);
