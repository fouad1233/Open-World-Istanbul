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
  // Light from the street or the next room, so the fronts are not black.
  b.light([0.6, h - 0.7, -d - 1.2], { color: '#ffe6c8', intensity: lamp * 0.8, range: 10, when: 'always' });
}

export const kitchen = (b: B): void => room(b, 4.2, 3.6, '#e6dcc2', ['terrazzo', '#cfc4b0'], [
  ['fridge', 1.78, -0.33], ['kitchen-drawers', 1.22, -0.3], ['kitchen-sink', 0.46, -0.3], ['cooker', -0.36, -0.3], ['kitchen-counter', -1.07, -0.3], ['dishwasher', -1.78, -0.3],
  ['extractor-hood', -0.36, -0.31, 0, 1.55], ['wall-cabinet', 0.35, -0.17, 0, 1.45], ['wall-cabinet-glass', -1.08, -0.17, 0, 1.45], ['kitchen-shelf', 1.25, -0.11, 0, 1.6],
  ['double-teapot', -0.5, -0.43, 0, 0.92], ['cooking-pot', -0.22, -0.17, 0, 0.92], ['bread-box', -1.75, -0.25, 0, 0.88], ['spice-rack', -1.3, -0.1, 0, 0.88], ['knife-block', -0.85, -0.18, 0, 0.88], ['toaster', -1.05, -0.4, 0, 0.88],
  ['kettle', 1.32, -0.2, 0, 0.88], ['plate-rack', 0.72, -0.3, 0, 0.9], ['oil-and-salt', 1.12, -0.2, 0, 0.88], ['pan-rail', 0.35, 0, 0, 0.8], ['microwave', -1.78, -0.2, 0, 1.45],
  ['kitchen-table', 0, -1.95], ['kitchen-chair', -0.35, -2.55, 2], ['kitchen-chair', 0.95, -1.95, -1], ['kitchen-chair', -1.0, -1.8, 1], ['pedal-bin', -1.85, -0.85], ['kitchen-island', 1.7, -2.3, 1],
], { dado: ['tile-white', '#e8efe9', 1.45] });

export const living = (b: B): void => room(b, 5.2, 4.2, '#dccfb0', ['parquet'], [
  ['wall-unit', 0.9, -0.23], ['television', 0.9, -0.25, 0, 0.6], ['wood-stove', -1.6, -0.3], ['pendulum-clock', -0.95, -0.01, 0, 1.45], ['evil-eye', -0.75, 0, 0, 1.3],
  ['carpet-medallion', 0, -2.2], ['doily-table', 0.1, -2.1], ['sofa-carved', 2.14, -2.2, 1], ['armchair-carved', -1.9, -1.6, -1], ['wing-chair', -1.85, -2.75, -1, 0, 1],
  ['floor-lamp', 2.3, -0.75], ['house-plant', -2.3, -0.45], ['framed-picture', 2.6, -2.2, 1, 1.4], ['framed-picture', -2.6, -2.1, -1, 1.4, 1], ['pouffe', 0.7, -3.1], ['old-radio', 1.96, -0.25, 0, 2.12],
  ['ornaments', -0.18, -0.25, 0, 2.12],
]);

export const bakery = (b: B): void => room(b, 6, 4.4, '#e9d9b8', ['terrazzo', '#d8c8a8'], [
  ['bread-shelf', 2.15, -0.26], ['pide-oven', 0.05, -0.76], ['bakery-rack', -1.55, -0.5], ['bakery-rack', -2.25, -0.5, 0, 0, 2], ['simit-counter', 1.3, -2.5], ['pastry-counter', -0.25, -2.5, 0, 0, 1],
  ['till', -1.45, -2.6, 0, 0.95], ['shop-counter-plain', -1.75, -2.6], ['brass-scales', -2.05, -2.6, 0, 0.95], ['pendant-lamp', 1.3, -2.4, 0, 2.7], ['pendant-lamp', -0.25, -2.4, 0, 2.7], ['pendant-lamp', -1.75, -2.4, 0, 2.7],
  ['open-sack', 2.65, -1.2, 0, 0, 4], ['evil-eye', 1.28, 0, 0, 2.3], ['bakery-tray', -0.95, -2.25, 0, 1.285],
], { lamp: 7, dado: ['tile-white', '#f1e8d4', 1.5] });

export const bazaar = (b: B): void => room(b, 6, 4.4, '#c9a676', ['marble-grey', '#b8b0a0'], [
  ['ceramics-shelf', 2.2, -0.23], ['carpet-rolls', 1.0, -0.3], ['wall-carpet', 0.05, 0, 0, 0.5], ['wall-carpet', -1.5, 0, 0, 0.5, 2], ['carpet-pile', -1.5, -0.6], ['jeweller-window', 2.6, -2.1, 1],
  ['spice-stand', 0.35, -2.1], ['nut-stand', -2.55, -2.2, -1], ['sack-trio', -1.15, -2.3], ['delight-tower', 0.0, -1.55, 0, 0.9], ['shop-counter-plain', 0.0, -1.35],
  ['lamp-cluster', 0.8, -1.9, 0, 3.1], ['lamp-cluster', -1.3, -1.6, 0, 3.1], ['dried-garlands', -2.4, -1.6, 1, 3], ['evil-eye', -0.72, 0, 0, 2.2],
], { h: 3.1, lamp: 4 });

export const meyhane = (b: B): void => room(b, 6.4, 5, '#c8a878', ['parquet', '#8a5a38'], [
  ['charcoal-grill', 2.2, -0.42], ['back-bar', 0, -0.18], ['bar-counter', 0, -1.5], ['bar-stool', 0.6, -2.05], ['bar-stool', -0.1, -2.05], ['doner-grill', -1.65, -0.45, 0, 0.88], ['kitchen-counter', -1.6, -0.35], ['espresso-machine', -0.85, -1.5, 0, 1.1],
  ['pendulum-clock', -2.4, 0, 0, 1.5], ['table-meze', 1.5, -3.3], ['cafe-chair', 1.2, -4.0, 2], ['cafe-chair', 1.8, -4.0, 2], ['cafe-chair', 1.2, -2.6], ['cafe-chair', 1.8, -2.6],
  ['table-laid', -1.6, -3.3, 0, 0, 1], ['cafe-chair', -1.3, -4.0, 2], ['cafe-chair', -1.9, -4.0, 2], ['cafe-chair', -1.3, -2.6], ['cafe-chair', -1.9, -2.6], ['pendant-lamp', 1.5, -3.3, 0, 2.7, 1], ['pendant-lamp', -1.6, -3.3, 0, 2.7, 1],
  ['picture-group', -3.2, -2.6, -1, 1.35], ['framed-picture', 3.2, -2.6, 1, 1.4, 1], ['old-radio', -2.75, -0.3, 0, 0.95], ['television-stand', -2.6, -0.3],
], { lamp: 4, dado: ['wood-dark', '#5a3622', 1.1] });

export const grocery = (b: B): void => room(b, 6.4, 4.8, '#ece8dc', ['terrazzo', '#dcd8cc'], [
  ['drinks-fridge-double', 2.45, -0.35], ['chilled-wall', 0.8, -0.42], ['shelf-grocery', -0.75, -0.22], ['shelf-cleaning', -1.98, -0.22, 0, 0, 1], ['greengrocer-stand', 2.35, -2.6, 1], ['shelf-grocery-double', 0.4, -2.2, 0, 0, 2],
  ['deli-counter', -2.55, -2.1, -1], ['shopping-trolley-full', -0.9, -3.0, 1], ['shopping-baskets', -2.8, -3.6, 1], ['magazine-rack', -2.95, -3.0, -1], ['ice-chest', 2.7, -4.05, 1], ['open-sign', 1.2, -0.02, 0, 2.2],
], { lamp: 9 });

export const mosque = (b: B): void => {
  b.mat('limestone-smooth').box(11, 7, 0.3, { z: 0.15 });
  for (const s of [-1, 1]) b.box(0.3, 7, 11, { x: s * 5.65, z: -5.5 });
  b.mat('stucco-white').box(11.6, 0.2, 11, { y: 7, z: -5.5 }).mat('iznik').box(11, 2.2, 0.03, { z: -0.015 });
  for (let i = 0; i < 9; i++) drawProp(b, 'mosque-carpet', { x: (i % 3 - 1) * 3.6, z: -1.8 - Math.floor(i / 3) * 3.6, ry: Math.PI });
  drawProp(b, 'minbar', { x: -3.4, z: -1.75 });
  drawProp(b, 'preacher-seat', { x: 4.2, z: -0.7 });
  drawProp(b, 'lamp-ring', { y: 5.2, z: -4.2 });
  for (const x of [0.8, 1.8]) drawProp(b, 'book-rest', { x, z: -1.4, y: 0.012 });
  b.light([0, 5.5, -6], { color: '#ffe2b8', intensity: 26, range: 14, when: 'always' });
};

export const garage = (b: B): void => room(b, 7.4, 6, '#b8b6ae', ['concrete', '#8d8a84'], [
  ['mechanic-bench', 2.4, -0.38], ['tool-trolley', 1.1, -0.5], ['tyre-rack', -2.5, -0.3], ['engine-hoist', 0.1, -1.6, 0], ['car-lift', -0.6, -3.0], ['oil-drum', -1.0, -0.45], ['oil-drum', -0.35, -0.42, 0, 0, 1],
  ['compressor', 3.0, -2.2, 1], ['tyre-stack', -3.2, -2.2], ['tyre-stack', 3.2, -3.4, 0, 0, 1], ['creeper', 1.7, -2.8, 0.4], ['wall-clock', 0.4, 0, 0, 2.3], ['lockers', -3.4, -3.9, -1],
], { h: 3.3, lamp: 10 });

export const office = (b: B): void => room(b, 6.2, 4.8, '#d8dcd8', ['parquet', '#9a8468'], [
  ['white-board', 0.1, 0, 0, 1], ['filing-cabinet', 2.7, -0.35], ['filing-cabinet', 2.2, -0.35], ['bookcase', -1.6, -0.2, 0, 0, 1], ['copier', -2.6, -0.4], ['office-desk', 1.4, -2.4], ['office-chair', 1.5, -3.2, 2.2], ['office-desk', -1.2, -2.4, 0, 0, 1], ['office-chair', -1.0, -3.2, 1.8],
  ['office-partition', 0.12, -2.3, 1], ['water-dispenser', 2.8, -1.4, 1], ['house-plant', -2.7, -1.4], ['wall-clock', -2.6, 0, 0, 2],
], { lamp: 9 });

export const clothes = (b: B): void => room(b, 6.2, 4.6, '#e9e2d6', ['parquet', '#b08a60'], [
  ['clothes-shelf', 2.4, -0.23], ['shoe-wall', 1.1, -0.22], ['hall-mirror', 0.05, 0, 0, 0.2], ['fitting-room', -1.05, -0.58], ['fitting-room', -2.25, -0.58, 0, 0, 1], ['clothes-table', 0.3, -2.1], ['clothes-rack', 2.4, -2.3, 1], ['dress-rack', -2.6, -2.4, 1],
  ['mannequin-woman', 1.3, -3.2], ['mannequin-man', -1.0, -3.3], ['mannequin-child', -0.35, -3.4], ['globe-lamp', 0.9, -1.4, 0, 2.7], ['globe-lamp', -0.9, -1.4, 0, 2.7],
], { lamp: 9 });

export const bath = (b: B): void => room(b, 3.8, 3.2, '#e4ece8', ['tile-white', '#c8d4d2'], [
  ['shower-cabin', 1.4, -0.46], ['wash-basin-cabinet', 0.35, -0.24], ['bath-mirror', 0.35, 0, 0, 1.2], ['toilet', -0.5, -0.34], ['washing-machine', -1.4, -0.3], ['laundry-basket', -1.6, -1.1, -1], ['bath-tub-feet', 1.3, -1.9, 1], ['towel-radiator', -1.88, -1.9, -1, 0.6], ['mop-and-bucket', -1.5, -2.5], ['fern', -1.4, -0.25, 0, 0.85],
], { lamp: 6, dado: ['tile-white', '#f1f4f2', 2.1] });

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

