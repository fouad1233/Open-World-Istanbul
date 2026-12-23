/** What every shop needs: shelves, fridges, till, belt, scales, baskets, trolleys. */
import type { PropSet } from '../types.ts';
import { type Goods, bottle, goodsRow, packet } from './goods.ts';
import { type B, behind, board, fronts, handle, legs, moving, panel, pick, plain, rod, seat, shell, stand, turned } from './parts.ts';

const STEEL = '#d5d9da';

export interface ShelfOptions {
  w?: number;
  h?: number;
  /** Goods per shelf board from the bottom; repeated when there are more boards. */
  goods?: readonly Goods[];
  /** Colour of boards and back. */
  color?: string;
  seed?: number;
  /** Goods on both sides, for the middle of the shop. */
  double?: boolean;
  /** Wooden instead of steel. */
  wood?: boolean;
}

/** Shop shelf full of goods with price rails; single against the wall, `double` in the middle of the room. */
export function shopShelf(b: B, o: ShelfOptions = {}): void {
  const { w = 1.2, h = o.double ? 1.45 : 2, goods = ['cleaning', 'bottles', 'packets', 'jars', 'tins'], color = '#ecebe4', seed = 0, double = false, wood = false } = o;
  const side = 0.42, d = double ? side * 2 : side, n = Math.round((h - 0.1) / 0.38), step = (h - 0.12) / n, mat = wood ? 'wood-light' : 'white';
  b.collideBox(w, h, d);
  if (plain(b, [mat, color, w, h, d])) return;
  const face = (c: B, k: number): void => {
    for (let i = 0; i < n; i++) {
      const y = 0.12 + i * step, depth = i ? side - 0.06 : side, z = side / 2 - depth / 2;
      c.mat(mat, color).box(w - 0.02, 0.022, depth - 0.01, { y: y - 0.022, z });
      // Price rail with little labels.
      c.mat('plastic', wood ? '#8a5a34' : '#c8352b').box(w - 0.02, 0.032, 0.006, { y: y - 0.03, z: side / 2 - depth - 0.001, skip: 'tbk' }).mat('white');
      for (let j = 0; j < 5; j++) panel(c, 0.05, 0.022, -w / 2 + (j + 0.5) * (w / 5), y - 0.025, side / 2 - depth - 0.0048);
      goodsRow(c, goods[i % goods.length]!, w - 0.05, step - 0.04, 0.24, seed * 13 + i + k * 50, y, side / 2 - depth + 0.015);
    }
  };
  b.mat(mat, color).box(w - 0.02, 0.1, d - 0.04).mat(wood ? 'wood-dark' : 'metal-painted', wood ? undefined : '#aeb4b6');
  for (const s of [-1, 1]) b.box(0.025, h, wood ? d : 0.05, { x: s * (w / 2 - 0.0125), z: double || wood ? 0 : side / 2 - 0.025 });
  b.mat(mat, color).box(w - 0.04, h - 0.1, 0.012, { y: 0.1, z: double ? 0 : side / 2 - 0.012 });
  if (double) b.at(0, 0, -side / 2, (c) => face(c, 0)).at({ z: side / 2, ry: Math.PI }, (c) => face(c, 1)); else face(b, 0);
  if (wood) b.mat('wood-dark').box(w + 0.05, 0.05, d + 0.03, { y: h, bevel: 0.01 });
}

/** Drinks fridge with glass doors as nodes `door`, light and coloured sign on top. */
export function drinksFridge(b: B, o: { doors?: 1 | 2; color?: string; seed?: number; goods?: readonly Goods[] } = {}): void {
  const { doors = 1, color = '#c8352b', seed = 0, goods = ['drinks'] } = o, w = 0.66 * doors, h = 2, d = 0.66, f = -d / 2;
  b.collideBox(w, h, d);
  b.light([0, 1.3, f - 0.15], { color: '#e8f4ff', intensity: 1.2, range: 2.4, when: 'always' });
  if (plain(b, ['white', color, w, h, d], ['led-white', '#cfe4ee', w - 0.1, 1.45, 0.01, 0, 0.25, f - 0.005])) return;
  b.mat('white', color).at(0, 0.02, 0.02, (c) => shell(c, w, h - 0.02, d - 0.04, 0.045)).box(w - 0.09, 0.2, d - 0.06, { y: 0.02, z: 0.02 }).box(w - 0.09, 0.24, d - 0.06, { y: h - 0.26, z: 0.02 });
  b.mat('black').box(w - 0.12, 0.13, 0.004, { y: 0.06, z: f + 0.012 }).mat('metal-painted', '#54595d');
  for (let i = 0; i < 5; i++) b.box(w - 0.14, 0.006, 0.008, { y: 0.075 + i * 0.024, z: f + 0.008 });
  moving(b, 'light', [0, h - 0.24, f + 0.012], (c) => { c.mat('led-white', '#f4f6f4').box(w - 0.08, 0.19, 0.012).mat('led-red', color); c.box(w * 0.55, 0.05, 0.004, { y: 0.09, z: -0.007 }).box(w * 0.3, 0.025, 0.004, { y: 0.045, z: -0.007 }); });
  b.mat('led-white', '#eef6fa').box(0.02, 1.42, 0.02, { x: -w / 2 + 0.06, y: 0.26, z: f + 0.09 }).box(0.02, 1.42, 0.02, { x: w / 2 - 0.06, y: 0.26, z: f + 0.09 }).mat('white', '#eef3f5').box(w - 0.09, 1.5, 0.004, { y: 0.24, z: d / 2 - 0.05 });
  for (let i = 0; i < 5; i++) {
    b.mat('chrome').box(w - 0.1, 0.008, d - 0.16, { y: 0.24 + i * 0.295, z: 0.02 });
    goodsRow(b, goods[i % goods.length]!, w - 0.16, 0.27, 0.12, seed * 7 + i, 0.248 + i * 0.295, f + 0.09);
  }
  for (let i = 0; i < doors; i++) {
    const s = i ? -1 : 1, x0 = doors === 1 ? w / 2 : s * w / 2, lw = w / doors;
    moving(b, 'door', [x0, 0.23, f + 0.01], (c) => {
      const x = -Math.sign(x0) * lw / 2, dh = 1.5;
      c.mat('black').box(lw - 0.01, 0.045, 0.03, { x }).box(lw - 0.01, 0.045, 0.03, { x, y: dh - 0.045 }).box(0.04, dh, 0.03, { x: x - lw / 2 + 0.025 }).box(0.04, dh, 0.03, { x: x + lw / 2 - 0.025 }).mat('glass', '#d5e6ea').box(lw - 0.08, dh - 0.09, 0.006, { x, y: 0.045 });
      handle(c, 0.45, -Math.sign(x0) * (lw - 0.03), dh * 0.55, -0.015, true);
    });
  }
}

/** Open chilled wall with milk, yoghurt and cheese, lit from above. */
export function chilledWall(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 1.8, seed = 0 } = o, h = 2, d = 0.8;
  b.collideBox(w, h, d);
  b.light([0, 1.6, -0.6], { color: '#eef6ff', intensity: 1.8, range: 3, when: 'always' });
  if (plain(b, ['white', '#e4e8ea', w, h, d])) return;
  b.mat('white', '#e4e8ea').box(w, 0.42, d, { bevel: 0.01 }).box(w, 0.28, d * 0.75, { y: h - 0.28, z: d * 0.125, bevel: 0.01 }).box(w, h - 0.4, 0.05, { y: 0.4, z: d / 2 - 0.025 });
  for (const s of [-1, 1]) b.at({ x: s * (w / 2 - 0.015), ry: Math.PI / 2 }, (c) => c.loft([-0.015, 0.015].map((z) => ({ z, outline: [[-d / 2, 0], [d / 2, 0], [d / 2, 0.42], [d / 4, h], [-d / 2, h]] as Array<[number, number]> })), { smooth: false }));
  b.mat('metal-painted', '#2f6fb0').box(w - 0.02, 0.05, 0.006, { y: 0.34, z: -d / 2 - 0.003 }).box(w - 0.02, 0.14, 0.006, { y: h - 0.2, z: -d / 4 - 0.003 }).mat('led-white').box(w - 0.1, 0.02, 0.05, { y: h - 0.3, z: -d / 4 + 0.04 });
  (['dairy', 'dairy', 'packets', 'jars'] as const).forEach((kind, i) => {
    const y = 0.43 + i * 0.33, front = -d / 2 + 0.05 + i * 0.1;
    if (i) b.mat('chrome', STEEL).box(w - 0.06, 0.014, d / 2 - 0.02 - front, { y: y - 0.014, z: (front + d / 2 - 0.02) / 2 }).mat('white').box(w - 0.06, 0.03, 0.004, { y: y - 0.022, z: front - 0.002 });
    goodsRow(b, kind, w - 0.08, 0.28, 0.2, seed + i, y, front + 0.01);
  });
}

/** Chest freezer with ice cream: two sliding glass lids as nodes `lid`. */
export function iceChest(b: B, o: { color?: string } = {}): void {
  const { color = '#2f7fc4' } = o, w = 1.2, h = 0.88, d = 0.64;
  b.collideBox(w, h, d);
  if (plain(b, ['white', '#f1f3f3', w, h, d], ['white', color, w, 0.3, 0.006, 0, 0.3, -d / 2 - 0.003])) return;
  b.mat('white', '#f1f3f3').box(w, 0.58, d, { y: 0.05, bevel: 0.012 }).box(w, 0.2, 0.04, { y: 0.63, z: d / 2 - 0.02 }).box(w, 0.2, 0.04, { y: 0.63, z: 0.02 - d / 2 });
  for (const s of [-1, 1]) b.box(0.04, 0.2, d - 0.08, { x: s * (w / 2 - 0.02), y: 0.63 });
  b.mat('white', color).box(w - 0.04, 0.36, 0.006, { y: 0.16, z: -d / 2 - 0.003 }).tint('#f4d03a');
  for (let i = 0; i < 5; i++) b.at({ x: -0.44 + i * 0.22, y: 0.25, z: -d / 2 - 0.0065, rz: 0.2 }, (c) => { c.mat('white', ['#f7c6cf', '#6b3f22', '#f4eeda', '#8fc06a', '#e8742a'][i]).box(0.07, 0.13, 0.002, { y: 0.03 }).tint('#e2c08a').box(0.014, 0.06, 0.002, { y: -0.03 }); });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) packet(b, 0.15, 0.05 + ((i + j) % 3) * 0.02, 0.14, -0.46 + i * 0.184, 0.7, -0.17 + j * 0.17, pick(['#d8302a', '#f4d03a', '#6b3f22', '#2f6fb0', '#f1ede0'], i * 2 + j), '#f4f4f2');
  b.mat('plastic', '#8d9397').box(w, 0.022, 0.05, { y: 0.83, z: d / 2 - 0.025 }).box(w, 0.022, 0.05, { y: 0.83, z: 0.025 - d / 2 }).box(0.05, 0.022, d - 0.1, { x: w / 2 - 0.025, y: 0.83 }).box(0.05, 0.022, d - 0.1, { x: 0.025 - w / 2, y: 0.83 });
  for (const s of [-1, 1]) moving(b, 'lid', [s * (w / 4 - 0.02), s > 0 ? 0.835 : 0.848, 0], (c) => c.mat('glass', '#d5e6ea').box(w / 2 - 0.03, 0.006, d - 0.1).mat('plastic', '#54595d').box(0.03, 0.014, d - 0.1, { x: -s * (w / 4 - 0.03) }));
}

/** Shop counter with wooden front and glass top part full of small sweets; the seller stands at +Z. */
export function shopCounter(b: B, o: { w?: number; color?: string; glass?: boolean; goods?: Goods; seed?: number } = {}): void {
  const { w = 1.4, color = '#8a5a34', glass = true, goods = 'medicine', seed = 0 } = o, h = 0.95, d = 0.55, g = glass ? 0.3 : 0;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', color, w, h, d])) return;
  b.mat('black').box(w - 0.04, 0.08, d - 0.06).mat('wood-dark', color).box(w, h - 0.12 - g, d - 0.02, { y: 0.08, bevel: 0.004 });
  for (let i = 0, n = Math.max(2, Math.round(w / 0.45)); i < n; i++) b.box(w / n - 0.06, h - 0.24 - g, 0.012, { x: -w / 2 + (i + 0.5) * (w / n), y: 0.14, z: -d / 2 + 0.006, bevel: 0.006 });
  if (glass) {
    const y = h - 0.04 - g;
    b.mat('white', '#f1ede0').box(w - 0.02, 0.01, d - 0.04, { y }).mat('chrome');
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.016, g, 0.016, { x: x * (w / 2 - 0.008), y, z: z * (d / 2 - 0.018) });
    goodsRow(b, goods, w - 0.08, 0.13, 0.14, seed, y + 0.01, -d / 2 + 0.05);
    goodsRow(b, goods, w - 0.08, 0.2, 0.14, seed + 1, y + 0.01, -d / 2 + 0.24);
    b.mat('glass', '#d5e6ea').box(w - 0.034, g, 0.006, { y, z: -d / 2 + 0.015 });
    for (const s of [-1, 1]) b.box(0.006, g, d - 0.06, { x: s * (w / 2 - 0.008), y });
  }
  b.mat(glass ? 'marble' : 'wood-dark', glass ? '#d8d4ca' : color).box(w + 0.03, 0.035, d + 0.03, { y: h - 0.035, bevel: 0.007 });
}

/** Electronic till with customer display, receipt and a cash drawer as node `drawer`. */
export function till(b: B): void {
  if (plain(b, ['black', undefined, 0.4, 0.34, 0.4])) return;
  b.mat('plastic', '#2b2d31').box(0.4, 0.09, 0.4, { bevel: 0.006 });
  moving(b, 'drawer', [0, 0.012, 0.2], (c) => { c.mat('plastic', '#3a3d42').box(0.38, 0.068, 0.012, { z: 0.004 }).box(0.36, 0.01, 0.34, { z: -0.17 }); for (let i = 0; i < 5; i++) c.mat('paper', pick(['#b0603a', '#5f9fbf', '#d9b04a', '#7fae7a', '#a06a9f'], i)).box(0.06, 0.012, 0.13, { x: -0.14 + i * 0.07, y: 0.01, z: -0.1 }); });
  b.mat('plastic', '#3a3d42').at({ y: 0.09, z: 0.04, rx: 0 }, (c) => c.box(0.05, 0.12, 0.05)).at({ y: 0.17, z: 0.05, rx: -0.35, ry: Math.PI }, (c) => { c.box(0.32, 0.22, 0.03, { bevel: 0.006 }).mat('led-blue', '#dfe9f2'); panel(c, 0.29, 0.18, 0, 0.02, -0.0155); c.mat('led-blue', '#5f8fd0'); for (let i = 0; i < 8; i++) panel(c, 0.06, 0.035, -0.1 + (i % 4) * 0.066, 0.035 + Math.floor(i / 4) * 0.045, -0.016); c.mat('led-green'); panel(c, 0.26, 0.03, 0, 0.15, -0.016); });
  b.mat('plastic', '#3a3d42').box(0.02, 0.14, 0.02, { x: 0.15, y: 0.09, z: -0.14 }).box(0.16, 0.05, 0.03, { x: 0.11, y: 0.22, z: -0.14, bevel: 0.004 }).mat('led-green');
  panel(b, 0.13, 0.026, 0.11, 0.232, -0.156);
  b.mat('plastic', '#2b2d31').box(0.11, 0.1, 0.14, { x: -0.13, y: 0.09, z: -0.1, bevel: 0.008 }).mat('paper').at({ x: -0.13, y: 0.185, z: -0.11, rx: -0.3 }, (c) => c.box(0.06, 0.09, 0.0012));
}

/** Supermarket checkout: moving belt with goods, scanner, till, bag hooks; the cashier sits at +Z. Belt = node `belt`. */
export function checkout(b: B, o: { color?: string } = {}): void {
  const { color = '#c8352b' } = o, w = 2.4, h = 0.85, d = 0.6;
  b.collideBox(w, h, d);
  if (plain(b, ['white', '#e4e8ea', w, h, d])) return;
  b.mat('white', '#e4e8ea').box(w, h - 0.08, d, { y: 0.05, bevel: 0.008 }).mat('black').box(w - 0.06, 0.05, d - 0.06).mat('white', color).box(w + 0.004, 0.12, d + 0.004, { y: 0.55 });
  b.mat('metal-painted', '#b2b7ba').box(w, 0.03, 0.05, { y: h - 0.03, z: -d / 2 + 0.025 }).box(w, 0.03, 0.05, { y: h - 0.03, z: d / 2 - 0.025 }).box(0.9, 0.03, d - 0.1, { x: -0.72, y: h - 0.03 });
  moving(b, 'belt', [0.48, h - 0.025, 0], (c) => c.mat('rubber', '#2a2c2e').box(1.38, 0.022, d - 0.11, { bevel: 0.004 }));
  b.mat('glass-dark').box(0.2, 0.004, 0.22, { x: -0.34, y: h }).mat('led-red').box(0.12, 0.002, 0.008, { x: -0.34, y: h + 0.004 });
  const y = h - 0.002;
  goodsRow(b, 'packets', 0.3, 0.24, 0.12, 5, y, -0.12);
  b.at(0.42, 0, 0, (c) => goodsRow(c, 'dairy', 0.3, 0.2, 0.12, 6, y, -0.1)).at(0.8, 0, 0.05, (c) => goodsRow(c, 'drinks', 0.24, 0.26, 0.12, 9, y, -0.1));
  b.mat('plastic', '#2b2d31').box(0.03, 0.03, 0.44, { x: 0.99, y, bevel: 0.006 });
  b.at({ x: -0.5, y: h, z: 0.13 }, (c) => c.at({ s: 0.8 }, () => till(c)));
  b.mat('chrome').cylinder(0.02, 1.15, { x: w / 2 - 0.08, y: h, z: d / 2 - 0.08, segments: 8 });
  b.mat('white', color).box(0.24, 0.24, 0.06, { x: w / 2 - 0.08, y: h + 1.15, z: d / 2 - 0.08, bevel: 0.01 }).mat('led-white');
  panel(b, 0.19, 0.19, w / 2 - 0.08, h + 1.175, d / 2 - 0.1105);
}

/** Shop scales with steel plate and display. */
export function shopScales(b: B): void {
  if (plain(b, ['white', '#e4e8ea', 0.34, 0.14, 0.34])) return;
  b.mat('white', '#e4e8ea').box(0.34, 0.075, 0.32, { taper: [0.94, 0.9], bevel: 0.008 }).mat('metal-painted', '#b2b7ba').box(0.33, 0.012, 0.25, { y: 0.09, z: -0.02, bevel: 0.004 }).cylinder(0.03, 0.02, { y: 0.074, z: -0.02, segments: 10 });
  b.mat('white', '#e4e8ea').box(0.03, 0.34, 0.03, { x: 0.1, y: 0.06, z: 0.145 }).box(0.26, 0.09, 0.05, { x: 0.03, y: 0.38, z: 0.145, bevel: 0.008 }).mat('led-green');
  panel(b, 0.21, 0.03, 0.03, 0.42, 0.1195);
  b.mat('black');
  panel(b, 0.22, 0.02, 0.03, 0.39, 0.1195);
}

/** Old balance with two brass pans and weights. */
export function brassScales(b: B): void {
  if (plain(b, ['brass', undefined, 0.5, 0.4, 0.2])) return;
  b.mat('wood-dark').box(0.3, 0.05, 0.16, { bevel: 0.008 }).mat('brass');
  turned(b, [[0.03, 0], [0.012, 0.04], [0.012, 0.34], [0.02, 0.37], [0, 0.4]], 0, 0.05, 0, 10);
  b.at({ y: 0.4, rz: 0.06 }, (c) => c.box(0.44, 0.014, 0.012, { bevel: 0.004 }));
  for (const s of [-1, 1]) { const x = s * 0.21, y = 0.4 + s * 0.013; for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.tube([[x, y, 0], [x + Math.cos(a) * 0.085, y - 0.24, Math.sin(a) * 0.085]], 0.0015, { segments: 3 }); } turned(b, [[0.02, 0], [0.09, 0.028], [0.088, 0.03], [0, 0.006]], x, y - 0.268, 0, 16); }
  for (let i = 0; i < 4; i++) b.cylinder(0.012 + i * 0.004, 0.022 + i * 0.007, { x: -0.1 + i * 0.045, y: 0.05, z: -0.05, segments: 9 });
}

/** Stack of wire or plastic shopping baskets. */
export function basketStack(b: B, o: { count?: number; color?: string } = {}): void {
  const { count = 7, color = '#c8352b' } = o;
  b.collideBox(0.46, 0.2 + count * 0.07, 0.32);
  if (plain(b, ['plastic', color, 0.44, 0.2 + count * 0.07, 0.3])) return;
  b.mat('plastic', color);
  for (let i = 0; i < count; i++) {
    const y = i * 0.075, last = i === count - 1;
    for (const s of [-1, 1]) b.at({ x: s * 0.2, y, rz: -s * 0.09 }, (c) => c.box(0.008, 0.22, 0.27)).at({ z: s * 0.133, y, rx: s * 0.09 }, (c) => c.box(0.4, 0.22, 0.008));
    if (last || !i) b.box(0.4, 0.008, 0.27, { y });
    b.tint(i % 2 ? color : color).box(0.46, 0.018, 0.012, { y: y + 0.21, z: -0.157 }).box(0.46, 0.018, 0.012, { y: y + 0.21, z: 0.157 });
  }
  const top = (count - 1) * 0.075 + 0.22;
  b.mat('black');
  for (const s of [-1, 1]) rod(b, [[-0.2, top, s * 0.1], [-0.16, top + 0.012, s * 0.02], [0.16, top + 0.012, s * 0.02], [0.2, top, s * 0.1]], 0.006, 5);
}

/** Supermarket trolley of steel wire with child seat; `goods` fills it. */
export function shoppingTrolley(b: B, o: { goods?: boolean; color?: string } = {}): void {
  const { goods = false, color = '#c8352b' } = o;
  b.collideBox(0.55, 1, 0.9);
  if (plain(b, ['chrome', undefined, 0.5, 0.45, 0.8, 0, 0.45], ['chrome', undefined, 0.45, 0.05, 0.8, 0, 0.15])) return;
  b.mat('metal-painted', '#c2c7ca');
  const F = -0.42, K = 0.36, side = (s: number): void => {
    // Outline and bars of one side; narrower and lower at the front.
    rod(b, [[s * 0.2, 0.55, F], [s * 0.22, 0.88, F], [s * 0.27, 0.98, K], [s * 0.24, 0.5, K]], 0.009, 5);
    for (let i = 1; i < 6; i++) { const k = i / 6; b.tube([[s * (0.2 + 0.02 * k), 0.55 + 0.33 * k, F], [s * (0.24 + 0.03 * k), 0.5 + 0.48 * k, K]], 0.003, { segments: 3 }); }
    for (let i = 1; i < 12; i++) { const k = i / 12, z = F + (K - F) * k; b.tube([[s * (0.2 + 0.04 * k), 0.55 - 0.05 * k, z], [s * (0.22 + 0.05 * k), 0.88 + 0.1 * k, z]], 0.003, { segments: 3 }); }
    rod(b, [[s * 0.24, 0.5, K], [s * 0.24, 0.2, K + 0.03], [s * 0.21, 0.16, F + 0.04]], 0.011, 5);
    rod(b, [[s * 0.27, 0.98, K], [s * 0.27, 1.02, K + 0.1]], 0.01, 5);
  };
  side(1); side(-1);
  for (let i = 0; i <= 8; i++) { const x = -0.2 + i * 0.05; b.tube([[x, 0.88, F], [x, 0.55, F], [x * 1.2, 0.5, K]], 0.003, { segments: 3 }); }
  for (let i = 1; i < 8; i++) { const k = i / 8; b.box(0.41 + 0.08 * k, 0.005, 0.005, { y: 0.55 - 0.05 * k, z: F + (K - F) * k }); }
  for (let i = 0; i < 5; i++) b.box(0.41, 0.005, 0.005, { y: 0.6 + i * 0.065, z: F }).box(0.5, 0.005, 0.005, { y: 0.56 + i * 0.09, z: K });
  b.box(0.42, 0.014, 0.014, { y: 0.16, z: F + 0.05 });
  b.mat('plastic', color).at({ x: -0.27, y: 1.02, z: K + 0.1, rz: -Math.PI / 2 }, (c) => c.cylinder(0.016, 0.54, { segments: 8 }));
  for (const x of [-0.2, 0.2]) for (const z of [F + 0.08, K]) b.mat('rubber', '#3a3d42').at({ x, y: 0.055, z, rz: Math.PI / 2 }, (c) => c.cylinder(0.055, 0.025, { y: -0.0125, segments: 12 })).mat('chrome').box(0.035, 0.1, 0.03, { x, y: 0.08, z });
  if (!goods) return;
  b.at(0, 0, -0.05, () => { goodsRow(b, 'packets', 0.36, 0.26, 0.16, 11, 0.56, -0.28); goodsRow(b, 'drinks', 0.4, 0.26, 0.1, 12, 0.55, -0.02); goodsRow(b, 'bags', 0.42, 0.26, 0.1, 13, 0.54, 0.16); });
}

/** Price board on two feet with chalk lines, or the glowing sign `AÇIK` for the window. */
export function openSign(b: B, o: { text?: string } = {}): void {
  const { text = 'AÇIK' } = o;
  if (plain(b, ['led-red', undefined, 0.5, 0.24, 0.03])) return;
  b.mat('black').box(0.54, 0.26, 0.02, { z: 0.011, bevel: 0.006 }).mat('led-red', '#ff3a28').text(text, 0.12, { y: 0.07, depth: 0.012 }).mat('led-blue').box(0.5, 0.008, 0.008, { y: 0.02, z: -0.004 }).box(0.5, 0.008, 0.008, { y: 0.232, z: -0.004 }).box(0.008, 0.22, 0.008, { x: -0.246, y: 0.02, z: -0.004 }).box(0.008, 0.22, 0.008, { x: 0.246, y: 0.02, z: -0.004 });
}

/** Magazine and newspaper stand with four tilted rows. */
export function magazineRack(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 0.9, seed = 0 } = o, h = 1.5, d = 0.4;
  b.collideBox(w, h, d);
  if (plain(b, ['metal-painted', '#3b4045', w, h, d])) return;
  b.mat('metal-painted', '#3b4045').box(w, 0.06, d);
  for (const s of [-1, 1]) b.box(0.025, h, 0.05, { x: s * (w / 2 - 0.0125), z: d / 2 - 0.03 });
  for (let r = 0; r < 4; r++) b.at({ y: 0.14 + r * 0.34, z: 0.02 + r * 0.03, rx: 0.32 }, (c) => {
    c.mat('metal-painted', '#54595d').box(w - 0.05, 0.3, 0.008, { z: 0.012 }).box(w - 0.05, 0.012, 0.06, { z: -0.02 }).box(w - 0.05, 0.05, 0.006, { z: -0.05 });
    for (let i = 0; i < 4; i++) { const x = -w / 2 + 0.13 + i * ((w - 0.26) / 3), t = seed + r * 4 + i; c.mat('paper', pick(['#d8302a', '#f1ede0', '#2f6fb0', '#e2b32c', '#26282c', '#7fae7a', '#d98aa5'], t * 3)).box(0.18, 0.25, 0.012, { x, y: 0.014, z: -0.004 }).tint(pick(['#f4f4f2', '#26282c', '#f4d03a'], t)); panel(c, 0.15, 0.04, x, 0.21, -0.0105); c.tint(pick(['#c9a27e', '#7fb0c0', '#e8d8b8', '#5f7a5a'], t)); panel(c, 0.12, 0.13, x, 0.05, -0.0105); }
  });
}

/** Lottery and chewing-gum stand for the counter. */
export function counterSweets(b: B): void {
  if (plain(b, ['plastic', '#e2b32c', 0.36, 0.24, 0.24])) return;
  b.mat('plastic', '#d8302a').box(0.36, 0.02, 0.24);
  for (let i = 0; i < 3; i++) b.box(0.36, 0.06 + i * 0.05, 0.012, { z: -0.04 + i * 0.075 });
  for (const s of [-1, 1]) b.box(0.01, 0.12, 0.24, { x: s * 0.175 });
  for (let i = 0; i < 3; i++) goodsRow(b, 'medicine', 0.33, 0.08, 0.05, i + 3, 0.02 + i * 0.045, -0.105 + i * 0.075);
  bottle(b, 0.06, 0.2, 0.3, 0, 0.02, '#e8d8c0', '#d8302a');
}

/** Stool or chair for the seller behind the counter. */
export function sellerStool(b: B): void {
  b.collideCylinder(0.18, 0.62);
  if (plain(b, ['leather', '#26282c', 0.34, 0.62, 0.34])) return;
  b.mat('chrome');
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; rod(b, [[Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * 0.12, 0.6, Math.sin(a) * 0.12]], 0.011); }
  b.torus(0.17, 0.008, { y: 0.2, segments: 16 }).mat('leather', '#26282c').cylinder(0.175, 0.05, { y: 0.59, segments: 18 });
}

const front = stand('shelf', -0.6, 'pickup');

export const SHOP: PropSet = {
  'shelf-grocery': { about: 'shop shelf 1.2 x 2 m with packets, tins, jars, bottles', build: (b, { seed }) => shopShelf(b, { seed }), spots: [front], tags: ['shop', 'grocery', 'storage'] },
  'shelf-grocery-double': { about: 'shelf for the middle of the shop 1.2 x 1.45 m, goods on both sides', build: (b, { seed }) => shopShelf(b, { seed, double: true, goods: ['bags', 'packets', 'tins', 'jars'] }), spots: [stand('shelf', -0.8, 'pickup')], tags: ['shop', 'grocery', 'storage'] },
  'shelf-snacks': { about: 'shelf 1 x 1.45 m with crisps and biscuits', build: (b, { seed }) => shopShelf(b, { w: 1, h: 1.45, seed, goods: ['bags', 'bags', 'packets', 'packets'] }), spots: [front], tags: ['shop', 'grocery', 'storage'] },
  'shelf-cleaning': { about: 'shelf 1.2 x 2 m with washing powder and cleaners', build: (b, { seed }) => shopShelf(b, { seed, goods: ['cleaning', 'cleaning', 'packets', 'cleaning', 'bottles'] }), spots: [front], tags: ['shop', 'grocery', 'storage'] },
  'shelf-wood': { about: 'old wooden shop shelf 1.2 x 2 m with jars and tins', build: (b, { seed }) => shopShelf(b, { seed, wood: true, color: '#b08a5c', goods: ['bottles', 'jars', 'tins', 'jars', 'packets'] }), spots: [front], tags: ['shop', 'grocery', 'storage'] },
  'shelf-pharmacy': { about: 'white pharmacy shelf 1.2 x 2.1 m with medicine', build: (b, { seed }) => shopShelf(b, { h: 2.1, seed, color: '#f6f8f8', goods: ['packets', 'medicine', 'medicine', 'bottles', 'medicine'] }), spots: [front], tags: ['shop', 'pharmacy', 'storage'] },
  'drinks-fridge': { about: 'drinks fridge 0.66 x 2 m, node door, node light', build: (b, { seed }) => drinksFridge(b, { seed, color: pick(['#c8352b', '#2f6fb0', '#2f7a3c'], seed) }), spots: [stand('fridge', -0.8, 'pickup')], tags: ['shop', 'cafe', 'light'] },
  'drinks-fridge-double': { about: 'drinks fridge with two doors 1.32 m, nodes door and door2', build: (b, { seed }) => drinksFridge(b, { seed, doors: 2, color: pick(['#26282c', '#2f6fb0'], seed), goods: ['drinks', 'dairy', 'drinks'] }), spots: [stand('fridge', -0.8, 'pickup')], tags: ['shop', 'cafe', 'light'] },
  'chilled-wall': { about: 'open chilled shelf 1.8 x 2 m with milk and cheese', build: (b, { seed }) => chilledWall(b, { seed }), spots: [stand('shelf', -0.8, 'pickup')], tags: ['shop', 'grocery', 'light'] },
  'ice-chest': { about: 'ice cream freezer 1.2 m, sliding nodes lid and lid2', build: (b, { seed }) => iceChest(b, { color: pick(['#2f7fc4', '#d8302a'], seed) }), spots: [stand('fridge', -0.7, 'pickup')], tags: ['shop', 'grocery'] },
  'shop-counter': { about: 'wooden counter 1.4 m with glass part; the seller stands at +Z', build: (b, { seed }) => shopCounter(b, { seed }), spots: [stand('counter', -0.65), behind(0.6)], tags: ['shop', 'counter'] },
  'shop-counter-plain': { about: 'plain wooden counter 1.4 m', build: (b, { seed }) => shopCounter(b, { glass: false, color: pick(['#8a5a34', '#5c3d28', '#c4a27a'], seed) }), spots: [stand('counter', -0.65), behind(0.6)], tags: ['shop', 'counter'] },
  till: { about: 'electronic till for a counter, node drawer opens to +Z', build: (b) => till(b), tags: ['shop', 'small', 'light'] },
  checkout: { about: 'supermarket checkout 2.4 m, node belt; the cashier sits at +Z', build: (b, { seed }) => checkout(b, { color: pick(['#c8352b', '#2f6fb0', '#e8742a'], seed) }), spots: [stand('counter', -0.65, 'idle', -0.4), behind(0.65, -0.4)], tags: ['shop', 'counter', 'grocery'] },
  'shop-scales': { about: 'electronic scales with display', build: (b) => shopScales(b), tags: ['shop', 'small'] },
  'brass-scales': { about: 'old brass balance with weights', build: (b) => brassScales(b), tags: ['shop', 'small'] },
  'shopping-baskets': { about: 'stack of seven shopping baskets', build: (b) => basketStack(b), breaksAt: 2, mass: 6, tags: ['shop', 'grocery'] },
  'shopping-trolley': { about: 'empty supermarket trolley', build: (b) => shoppingTrolley(b), breaksAt: 2, mass: 18, tags: ['shop', 'grocery'] },
  'shopping-trolley-full': { about: 'supermarket trolley with goods', build: (b) => shoppingTrolley(b, { goods: true }), breaksAt: 2, mass: 32, tags: ['shop', 'grocery'] },
  'open-sign': { about: 'glowing sign AÇIK for the window', build: (b) => openSign(b), tags: ['shop', 'light', 'wall'] },
  'magazine-rack': { about: 'magazine stand 0.9 x 1.5 m', build: (b, { seed }) => magazineRack(b, { seed }), spots: [front], tags: ['shop', 'grocery', 'bookshop'] },
  'counter-sweets': { about: 'chewing gum and lollies beside the till', build: (b) => counterSweets(b), tags: ['shop', 'small'] },
  'seller-stool': { about: 'high round stool 0.63 m', build: (b) => sellerStool(b), spots: [seat(0, 0.64, 0)], tags: ['shop', 'seat'] },
};
