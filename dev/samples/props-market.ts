/** Catalogue of `@kit/props/market` and `@kit/props/hand`. The default export draws every prop in rows, the named ones one group each. */
import type { ModelBuilderApi } from '@contracts';
import type { PropSet } from '../../src/kit/props/types.ts';
import { buildModel } from '../../src/kit/model/index.ts';
import * as m from '../../src/kit/props/market/index.ts';
import * as h from '../../src/kit/props/hand/index.ts';

type B = ModelBuilderApi;

/** Props side by side from left to right for the reader, `perRow` in a line, the first line in front, `lift` metres above the ground. */
function row(b: B, set: PropSet, gap: number, perRow = 99, depth = gap * 1.2, lift = 0): void {
  const all = Object.values(set);
  all.forEach((def, i) => {
    const line = Math.floor(i / perRow), n = Math.min(perRow, all.length - line * perRow);
    b.at({ x: ((n - 1) / 2 - (i % perRow)) * gap, y: lift, z: line * depth }, (c) => def.build(c, { seed: i }));
  });
}
const part = (set: PropSet, from: number, to = 999): PropSet => Object.fromEntries(Object.entries(set).slice(from, to));
/** Board that leans towards the reader, so that a view from the front looks down on plates. */
const table = (b: B, w: number, d: number, fn: () => void): void => { b.at({ rx: -0.75 }, () => { b.at({ y: -0.02, z: d / 2 - 0.2 }, () => b.mat('wood-dark', '#6a4a34').box(w, 0.02, d)); fn(); }); };

export const tableware = (b: B): void => table(b, 1.9, 1.15, () => row(b, m.TABLEWARE, 0.34, 6, 0.55));
export const kebabs = (b: B): void => table(b, 1.3, 0.72, () => row(b, part(m.PLATES, 0, 6), 0.42, 3, 0.32));
export const pastries = (b: B): void => table(b, 1.75, 0.75, () => row(b, part(m.PLATES, 6, 14), 0.42, 4, 0.34));
export const homeCooking = (b: B): void => table(b, 1.75, 1.05, () => row(b, part(m.PLATES, 14), 0.42, 4, 0.33));
export const produce = (b: B): void => { b.at({ rx: -0.45 }, () => row(b, m.PRODUCE, 0.62, 8, 0.6)); };
export const carts = (b: B): void => row(b, m.CARTS, 2.05, 7, 2.6);
export const stalls = (b: B): void => row(b, m.STALLS, 3.2, 5, 4);
export const wares = (b: B): void => row(b, m.WARES, 2.2, 6, 2.6);
export const cafe = (b: B): void => row(b, m.CAFE, 1.9, 7, 2);
export const sunshades = (b: B): void => row(b, m.SUNSHADES, 5.2, 6, 5);
export const shop = (b: B): void => row(b, m.SHOP, 1.8, 8, 2);
export const eat = (b: B): void => row(b, h.EAT, 0.24, 10, 0.3, 0.12);
export const carry = (b: B): void => row(b, h.CARRY, 0.62, 10, 1.1, 1);
export const tools = (b: B): void => row(b, h.TOOLS, 0.5, 10, 0.9, 1);
export const weapons = (b: B): void => { b.at({ ry: 1.1 }, () => row(b, h.WEAPONS, 0.5, 5, 1.2, 0.3)); };

/** Laid table seen from a chair: food from one metre. */
export function feast(b: B): void {
  b.at({ y: 0.75 }, () => m.tableCloth(b, 1.7, 0.95, { color: '#b8323a' })); b.mat('wood-dark').box(1.66, 0.7, 0.9, { y: 0.04 });
  const put = (id: string, x: number, z: number, ry = 0, seed = 0): void => { b.at({ x, y: 0.756, z, ry }, () => (m.market[id] ?? h.hand[id])!.build(b, { seed })); };
  put('dish-adana', 0.1, -0.27, 0.1); put('dish-menemen', -0.35, -0.2, 0.3); put('dish-breakfast', 0.52, -0.24); put('dish-lahmacun', -0.62, 0.02, 0.4);
  put('dish-baklava', 0.36, 0.04); put('dish-kunefe', 0.1, 0.06); put('dish-pide', -0.2, 0.12, 0.15); put('dish-salad', 0.62, 0.06); put('dish-bread-basket', 0.5, 0.3, 0.3); put('samovar', -0.55, 0.32, 0.5);
  put('tea-set', 0.33, -0.36); put('tea-set', -0.12, -0.38, 0.8); put('ayran-mug', -0.62, -0.3); put('coffee-set', 0.72, -0.36, 0.4); put('dish-iskender', 0.12, 0.3, -0.1); put('dish-fried-fish', -0.22, 0.34); put('table-vase', 0.7, 0.3);
}

/** Corner of a bazaar street: how the parts look together. */
export function bazaar(b: B): void {
  b.mat('cobble').box(13, 0.02, 9, { y: -0.02, z: 1.5 });
  b.at({ z: 5 }, () => { b.mat('plaster', '#d9b98a').box(13, 4.6, 0.3); b.mat('wood-dark').box(13, 0.5, 0.1, { y: 2.95, z: -0.18 }); });
  for (const [x, kind, color] of [[4.2, 'straight', '#a8272c'], [0, 'striped', '#2f6b4a'], [-4.2, 'basket', '#1f4f7a']] as const) b.at({ x, z: 4.82 }, () => m.awning(b, { kind, color, w: 3.8, d: 1.2 }));
  const put = (id: string, x: number, z: number, ry = 0, seed = 0): void => { b.at({ x, z, ry }, () => (m.market[id] ?? h.hand[id])!.build(b, { seed })); };
  put('baklava-counter', 4.6, 4.1); put('kebab-counter', 0.2, 4.1); put('lamp-stand', -3.2, 4.2); put('souvenir-stand', -5.2, 4.1);
  put('stall-spices', -4.3, 1.4, 0.12); put('simit-cart', 1.9, 0.2, -0.3); put('stall-fruit', 4.9, 0.9, -0.15);
  put('cafe-set-2', -0.5, 0.9, 0.3, 0); put('chalk-board', -1.5, 2.7, 0.2); put('flower-bucket', 2.7, 2.5, 0, 0); put('flower-bucket', 3.1, 2.5, 0, 2); put('flower-bucket', 2.9, 2.1, 0, 3);
  put('tea-house-set', -1.9, -0.9, 0.2);
}

/** All props sorted by height, the low ones in front, in lines of about 30 m: one picture shows the whole kit. */
export default function catalogue(b: B): void {
  const all = Object.entries({ ...m.market, ...h.hand }).map(([id, def], seed) => ({ def, seed, id, ...buildModel((c) => def.build(c, { seed }), { lod: 1 }).bounds }));
  all.sort((p, q) => p.max[1] - p.min[1] - (q.max[1] - q.min[1]));
  let x = 0, z = 0, line: typeof all = [];
  const flush = (): void => {
    const front = Math.max(...line.map((p) => -p.min[2])), back = Math.max(...line.map((p) => p.max[2]));
    let at = x / 2;
    z += front;
    for (const p of line) { b.at(at - p.max[0], -Math.min(0, p.min[1]), z, (c) => p.def.build(c, { seed: p.seed })); at -= p.max[0] - p.min[0] + 0.15; }
    z += back + 0.35;
    x = 0; line = [];
  };
  for (const p of all) { line.push(p); x += p.max[0] - p.min[0] + 0.15; if (x > 6 + z * 1.1) flush(); }
  if (line.length) flush();
}
