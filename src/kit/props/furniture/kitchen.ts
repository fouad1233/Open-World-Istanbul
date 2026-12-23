/** Fitted kitchen: base units that stand side by side, sink, cooker, fridge, wall cupboards. */
import type { PropSet } from '../types.ts';
import { bottle, goodsRow, loaf } from './goods.ts';
import { type B, board, dice, fronts, handle, moving, panel, pick, plain, rod, shell, stand } from './parts.ts';

export interface UnitOptions {
  /** Width, metres. */
  w?: number;
  /** Fronts. */
  color?: string;
  /** Worktop. */
  top?: string;
}

/** Height of every worktop. */
export const WORKTOP = 0.88;
const DEPTH = 0.6, CREAM = '#e9e2d0', STONE = '#6f6a64', WHITE = '#f1f1ee', INOX = '#c3c7ca';
const KITCHENS = [['#e9e2d0', '#6f6a64'], ['#8fa79b', '#e2ddd2'], ['#b98a5c', '#3d3b3a'], ['#dfe4e6', '#8a7f74']] as const;

function body(b: B, w: number, color: string): void {
  b.mat('white', color).box(w, 0.74, DEPTH - 0.05, { y: 0.1, z: 0.025, skip: 'tb' }).mat('black').box(w - 0.01, 0.1, DEPTH - 0.12, { z: 0.05, skip: 'tb' });
}
function worktop(b: B, w: number, top: string): void {
  b.mat('marble', top).box(w, 0.04, DEPTH + 0.02, { y: WORKTOP - 0.04, z: -0.01, bevel: 0.004 }).box(w, 0.06, 0.015, { y: WORKTOP, z: DEPTH / 2 - 0.0075, skip: 'b' });
}
const unitFar = (b: B, w: number, color: string, top: string): boolean => plain(b, ['white', color, w, 0.84, DEPTH], ['marble', top, w, 0.04, DEPTH + 0.02, 0, 0.84]);

/** Base unit with doors and a worktop; units stand side by side without a gap. */
export function kitchenCounter(b: B, o: UnitOptions = {}): void {
  const { w = 0.8, color = CREAM, top = STONE } = o;
  b.collideBox(w, WORKTOP, DEPTH);
  if (unitFar(b, w, color, top)) return;
  body(b, w, color);
  fronts(b, w, 0.74, Math.max(1, Math.round(w / 0.42)), { tint: color, y: 0.1, z: -DEPTH / 2, frame: true });
  worktop(b, w, top);
}

/** Base unit with four drawers; the top one stands open on the cutlery when `open`. The top drawer is the node `drawer`. */
export function kitchenDrawers(b: B, o: UnitOptions = {}): void {
  const { w = 0.5, color = CREAM, top = STONE } = o;
  b.collideBox(w, WORKTOP, DEPTH);
  if (unitFar(b, w, color, top)) return;
  body(b, w, color);
  fronts(b, w, 0.555, 1, { tint: color, y: 0.1, z: -DEPTH / 2, rows: 3 });
  b.mat('black');
  panel(b, w - 0.01, 0.18, 0, 0.657, -DEPTH / 2 + 0.021);
  moving(b, 'drawer', [0, 0.657, -DEPTH / 2], (c) => {
    c.mat('white', color).box(w - 0.005, 0.178, 0.02, { z: 0.01, bevel: 0.003 });
    handle(c, 0.16, 0, 0.11, 0);
    c.mat('wood-light').box(w - 0.05, 0.012, 0.45, { y: 0.03, z: 0.25 });
    for (const s of [-1, 1]) c.box(0.012, 0.1, 0.45, { x: s * (w / 2 - 0.03), y: 0.03, z: 0.25 });
    c.mat('metal-painted', '#b2b7ba');
    for (let i = 0; i < 9; i++) c.box(0.014, 0.008, 0.19, { x: -w / 2 + 0.07 + (i * (w - 0.14)) / 8, y: 0.043, z: 0.15 });
  });
  worktop(b, w, top);
}

/** Corner unit, w x w, open to the front and to the left end of the row. */
export function kitchenCorner(b: B, o: UnitOptions = {}): void {
  const { w = 0.9, color = CREAM, top = STONE } = o, inner = w - DEPTH;
  b.collideBox(w, WORKTOP, DEPTH, { z: (w - DEPTH) / 2 }).collideBox(DEPTH, WORKTOP, inner, { x: -(w - DEPTH) / 2, z: -DEPTH / 2 });
  if (plain(b, ['white', color, w, WORKTOP, w])) return;
  const L = (k: number): Array<[number, number]> => [[-w / 2, w / 2], [w / 2, w / 2], [w / 2, w / 2 - DEPTH + k], [-w / 2 + DEPTH - k, w / 2 - DEPTH + k], [-w / 2 + DEPTH - k, -w / 2], [-w / 2, -w / 2]];
  b.mat('white', color).at(0, 0.1, 0, (c) => c.extrude(L(0.03), 0.74, { caps: 'none' })).mat('black').extrude(L(0.1), 0.1, { caps: 'none' });
  b.at(w / 2 - inner / 2, 0, w / 2 - DEPTH / 2, (c) => fronts(c, inner - 0.02, 0.74, 1, { tint: color, y: 0.1, z: -DEPTH / 2, frame: true }));
  b.at({ x: -w / 2 + DEPTH / 2, z: -w / 2 + inner / 2, ry: -Math.PI / 2 }, (c) => fronts(c, inner - 0.02, 0.74, 1, { tint: color, y: 0.1, z: -DEPTH / 2, frame: true }));
  b.mat('marble', top).at(0, WORKTOP - 0.04, 0, (c) => c.extrude(L(-0.02), 0.04, { bevel: 0.004 }));
}

/** Sink unit: steel bowl with drainer, curved tap, washing-up liquid and sponge. */
export function kitchenSink(b: B, o: UnitOptions = {}): void {
  const { w = 1, color = CREAM, top = STONE } = o, bw = 0.4, bd = 0.36, bx = -w / 2 + 0.28;
  b.collideBox(w, WORKTOP, DEPTH);
  if (unitFar(b, w, color, top)) return;
  body(b, w, color);
  fronts(b, w, 0.74, 2, { tint: color, y: 0.1, z: -DEPTH / 2, frame: true });
  b.mat('marble', top);
  // Worktop as four strips round the bowl.
  const z0 = -DEPTH / 2 - 0.02, z1 = DEPTH / 2, zb = 0.0, y = WORKTOP - 0.04;
  b.box(w, 0.04, zb - bd / 2 - z0, { y, z: (z0 + zb - bd / 2) / 2 }).box(w, 0.04, z1 - zb - bd / 2, { y, z: (z1 + zb + bd / 2) / 2 });
  b.box(bx - bw / 2 + w / 2, 0.04, bd, { y, x: (-w / 2 + bx - bw / 2) / 2, z: zb }).box(w / 2 - bx - bw / 2, 0.04, bd, { y, x: (w / 2 + bx + bw / 2) / 2, z: zb });
  b.mat('metal-painted', INOX).at(bx, WORKTOP - 0.19, zb, (c) => {
    c.box(bw, 0.004, bd).box(0.006, 0.192, bd, { x: -bw / 2 }).box(0.006, 0.192, bd, { x: bw / 2 }).box(bw, 0.192, 0.006, { z: -bd / 2 }).box(bw, 0.192, 0.006, { z: bd / 2 });
    c.mat('black').cylinder(0.03, 0.002, { y: 0.0045, segments: 12 });
  });
  const dx = (bx + bw / 2 + w / 2) / 2 + 0.01, dw = w / 2 - bx - bw / 2 - 0.05;
  b.mat('metal-painted', INOX).box(dw, 0.004, bd, { x: dx, y: WORKTOP, z: zb });
  for (let i = 0; i < 6; i++) b.box(dw - 0.05, 0.004, 0.008, { x: dx, y: WORKTOP + 0.004, z: zb - bd / 2 + 0.05 + i * 0.052 });
  b.mat('chrome');
  rod(b, [[bx, WORKTOP, 0.23], [bx, WORKTOP + 0.24, 0.23], [bx, WORKTOP + 0.29, 0.18], [bx, WORKTOP + 0.29, 0.08], [bx, WORKTOP + 0.24, 0.05]], 0.012, 8);
  b.cylinder(0.024, 0.05, { x: bx, y: WORKTOP, z: 0.23, segments: 10 }).at({ x: bx + 0.03, y: WORKTOP + 0.06, z: 0.23, rz: -1.1 }, (c) => c.cylinder(0.007, 0.08, { segments: 6 }));
  bottle(b, 0.032, 0.2, bx + 0.28, WORKTOP, 0.235, '#6fae3a', '#f1f1ee', '#f3e35a');
  b.mat('plastic', '#e8c63a').box(0.09, 0.03, 0.06, { x: bx + 0.38, y: WORKTOP, z: 0.23, bevel: 0.004 }).tint('#3f7f46').box(0.09, 0.01, 0.06, { x: bx + 0.38, y: WORKTOP + 0.03, z: 0.23 });
}

/** Free-standing cooker: hob with four rings and node `flame`, knobs, oven with node `door` (hinge below), node `rack` and glowing node `light`. */
export function cooker(b: B, o: { color?: string } = {}): void {
  const { color = WHITE } = o, w = 0.6, d = DEPTH, f = -d / 2, y0 = 0.2, h = 0.46;
  b.collideBox(w, WORKTOP, d);
  if (plain(b, ['white', color, w, WORKTOP, d], ['black', undefined, w - 0.1, 0.4, 0.01, 0, 0.22, f - 0.005])) return;
  b.mat('white', color);
  for (const s of [-1, 1]) b.box(0.04, 0.84, d - 0.02, { x: s * (w / 2 - 0.02), y: 0.03, z: 0.01 });
  b.box(w - 0.08, 0.84, 0.02, { y: 0.03, z: d / 2 - 0.01 }).box(w - 0.08, 0.17, d - 0.04, { y: 0.03, skip: 'k' }).box(w - 0.08, 0.2, d - 0.04, { y: y0 + h, skip: 'k' });
  b.box(w - 0.012, 0.135, 0.02, { y: 0.045, z: f + 0.01, bevel: 0.004 });
  for (const [x, z] of [[-0.26, -0.25], [0.26, -0.25], [-0.26, 0.25], [0.26, 0.25]] as const) b.mat('black').cylinder(0.02, 0.03, { x, z, segments: 8 });
  // Enamelled inside.
  b.mat('metal-painted', '#2b2c30').box(0.004, h, d - 0.06, { x: -w / 2 + 0.043, y: y0 }).box(0.004, h, d - 0.06, { x: w / 2 - 0.043, y: y0 }).box(w - 0.08, h, 0.004, { y: y0, z: d / 2 - 0.03 }).box(w - 0.08, 0.004, d - 0.06, { y: y0 }).box(w - 0.08, 0.004, d - 0.06, { y: y0 + h - 0.004 });
  moving(b, 'light', [0, y0, 0], (c) => {
    c.mat('led-amber', '#ff8a3a').box(0.4, 0.006, 0.02, { y: 0.01, z: 0.1 }).box(0.4, 0.006, 0.02, { y: 0.01, z: -0.1 }).box(0.4, 0.006, 0.02, { y: h - 0.02 }).tint('#ffd9a0').sphere(0.02, { x: 0.18, y: h - 0.08, z: 0.25, segments: 8 });
  });
  moving(b, 'rack', [0, y0 + 0.2, 0], (c) => {
    c.mat('chrome');
    for (let i = 0; i < 11; i++) c.box(0.005, 0.005, 0.46, { x: -0.23 + i * 0.046 });
    c.box(0.5, 0.007, 0.007, { z: -0.23 }).box(0.5, 0.007, 0.007, { z: 0.23 });
    // Baking dish with a dish just browned.
    c.mat('metal-painted', '#4d5a5c').box(0.36, 0.05, 0.28, { y: 0.006, taper: 1.05 }).mat('food', '#b8702c').box(0.34, 0.006, 0.26, { y: 0.055, bevel: 0.003 });
  });
  moving(b, 'door', [0, y0 - 0.01, f], (c) => {
    const k = h + 0.02;
    c.mat('white', color).box(w - 0.012, 0.07, 0.03, { z: -0.005, bevel: 0.004 }).box(w - 0.012, 0.09, 0.03, { y: k - 0.09, z: -0.005, bevel: 0.004 });
    for (const s of [-1, 1]) c.box(0.07, k, 0.028, { x: s * (w / 2 - 0.041), z: -0.004 });
    c.mat('glass-dark').box(w - 0.15, k - 0.16, 0.008, { y: 0.07, z: -0.008 });
    handle(c, 0.4, 0, k - 0.04, -0.02);
  });
  b.mat('white', color).box(w - 0.006, 0.1, 0.02, { y: 0.735 - 0.04, z: f + 0.01, bevel: 0.003 });
  for (let i = 0; i < 6; i++) b.at({ x: -0.23 + i * 0.092, y: 0.748, z: f - 0.012, rx: Math.PI / 2 }, (c) => c.mat('black').cylinder(0.019, 0.022, { y: -0.011, segments: 10 }).mat('white').box(0.003, 0.002, 0.018, { y: -0.013, z: 0.008 }));
  // Hob.
  b.mat('metal-painted', INOX).box(w, 0.02, d, { y: WORKTOP - 0.02, bevel: 0.005 });
  const RINGS = [[-0.14, 0.13, 0.045], [0.14, 0.13, 0.055], [-0.14, -0.13, 0.055], [0.14, -0.13, 0.036]] as const;
  for (const [x, z, r] of RINGS) {
    b.mat('metal-painted', '#8d9397').cylinder(r, 0.012, { x, y: WORKTOP, z, segments: 12 }).mat('black').cylinder(r * 0.75, 0.008, { x, y: WORKTOP + 0.012, z, segments: 12 });
  }
  b.mat('iron-black');
  for (const s of [-1, 1]) {
    b.box(0.25, 0.01, 0.01, { x: s * 0.14, y: WORKTOP + 0.03, z: 0.24 }).box(0.25, 0.01, 0.01, { x: s * 0.14, y: WORKTOP + 0.03, z: -0.24 }).box(0.01, 0.01, 0.49, { x: s * 0.265, y: WORKTOP + 0.03 }).box(0.01, 0.01, 0.49, { x: s * 0.015, y: WORKTOP + 0.03 });
    for (const z of [-0.13, 0.13]) b.box(0.25, 0.01, 0.008, { x: s * 0.14, y: WORKTOP + 0.032, z });
    b.box(0.008, 0.01, 0.48, { x: s * 0.14, y: WORKTOP + 0.032 });
    for (const x of [0.015, 0.265]) for (const z of [-0.24, 0.24]) b.box(0.01, 0.03, 0.01, { x: s * x, y: WORKTOP, z });
  }
  moving(b, 'flame', [0, WORKTOP + 0.012, 0], (c) => {
    for (const [x, z, r] of RINGS.slice(1, 3)) c.at(x, 0, z, (k) => k.ring(10, r, (q) => q.mat('led-blue', '#4f8cff').cone(0.007, 0.022, { segments: 4, caps: false })));
  });
}

/** Extractor hood with chimney and lamp; its lower edge is at y = 0, hang it 0.65 m above the hob. */
export function extractorHood(b: B, o: { w?: number } = {}): void {
  const { w = 0.6 } = o;
  if (plain(b, ['metal-painted', INOX, w, 0.35, 0.48, 0, 0, 0.06])) return;
  b.mat('metal-painted', INOX).box(w, 0.05, 0.5, { z: 0.05, skip: 'b' }).box(w, 0.2, 0.5, { y: 0.05, z: 0.05, taper: [0.42, 0.5], skip: 'b' }).box(0.25, 0.65, 0.25, { y: 0.24, z: 0.05, skip: 'b' });
  b.mat('metal-painted', '#54595d').at({ z: 0.05, rx: Math.PI }, (c) => c.box(w - 0.03, 0.002, 0.46, { y: -0.012 }));
  moving(b, 'light', [0, 0, 0.05], (c) => { for (const s of [-1, 1]) c.mat('led-white', '#fff0d0').box(0.09, 0.01, 0.05, { x: s * w * 0.28, y: 0.002, z: -0.15 }); });
  b.light([0, -0.05, -0.05], { color: '#ffe2b0', intensity: 1.2, range: 2.2, when: 'night' });
}

/** Fridge with freezer below: two doors as nodes `door`, shelves full of food, node `light`. */
export function fridge(b: B, o: { color?: string; seed?: number } = {}): void {
  const { color = WHITE, seed = 0 } = o, w = 0.6, h = 1.82, d = 0.62, split = 0.62, f = -d / 2, t = 0.04;
  b.collideBox(w, h, d);
  if (plain(b, ['white', color, w, h, d], ['black', undefined, w, 0.012, 0.004, 0, split, f - 0.001])) return;
  b.mat('white', color).at(0, 0.04, 0.03, (c) => shell(c, w, h - 0.04, d - 0.06, t)).mat('black').box(w - 0.04, 0.05, d - 0.1, { z: 0.03 });
  b.mat('white', '#f7f8f8').box(w - 2 * t, 0.05, d - 0.1, { y: split - 0.03, z: 0.03 });
  const roll = dice(seed + 5), at = f + 0.09, iw = w - 2 * t - 0.01;
  // Freezer baskets.
  for (const y of [0.1, 0.27, 0.43]) b.mat('plastic', '#dfe8ec').box(iw, 0.13, 0.42, { y, z: 0.03 });
  const rows = [['packets', 0.86], ['dairy', 1.12], ['jars', 1.36], ['bottles', 1.52]] as const;
  for (const [kind, y] of rows) {
    if (kind !== 'bottles') b.mat('glass', '#d8ecee').box(iw, 0.006, 0.42, { y: y - 0.006, z: 0.04 });
    if (kind !== 'bottles') goodsRow(b, kind, iw - 0.06, 0.2, 0.2, Math.floor(roll() * 99), y, at + 0.03);
  }
  b.mat('plastic', '#cfe0e4').box(iw, 0.14, 0.4, { y: split + 0.03, z: 0.04 });
  for (let i = 0; i < 6; i++) b.mat('food', pick(['#c4382a', '#5f8f3a', '#e08a2a', '#6f3a6a'], i)).sphere(0.04, { x: -0.2 + i * 0.08, y: split + 0.13, z: at + 0.1, segments: 8 });
  b.mat('food', '#8a5a2c').cylinder(0.11, 0.07, { x: 0.1, y: 1.58, z: 0.05, segments: 12 });
  b.mat('glass', '#d8ecee').box(iw, 0.006, 0.42, { y: 1.574, z: 0.04 }).mat('food', '#e8b64a').box(0.14, 0.08, 0.1, { x: -0.15, y: 1.58, z: 0.03, bevel: 0.01 });
  moving(b, 'light', [0, h - 0.06, 0.1], (c) => c.mat('led-white', '#f4faff').box(0.2, 0.012, 0.06, { y: -0.012 }));
  const leaf = (len: number, grip: number, inside: boolean) => (c: B): void => {
    c.mat('white', color).box(w - 0.004, len, 0.05, { x: -w / 2, z: -0.025 + 0.055, bevel: 0.01 }).mat('rubber', '#9ba0a3').box(w - 0.03, len - 0.03, 0.006, { x: -w / 2, y: 0.015, z: 0.058 });
    handle(c, 0.34, -w + 0.05, grip, 0.005, true);
    if (!inside) return;
    for (const y of [0.1, 0.42, 0.72]) c.mat('plastic', '#e6eff2').box(w - 0.14, 0.06, 0.08, { x: -w / 2, y, z: 0.1 });
    c.at(-w / 2, 0.12, 0.14, () => c.at({ ry: Math.PI }, () => goodsRow(c, 'drinks', w - 0.18, 0.28, 0.08, seed + 1)));
    c.at(-w / 2, 0.74, 0.14, () => c.at({ ry: Math.PI }, () => goodsRow(c, 'jars', w - 0.18, 0.2, 0.08, seed + 2)));
    for (let i = 0; i < 7; i++) c.mat('food', '#e9cda6').sphere(0.024, { x: -0.12 - i * 0.055, y: 0.47, z: 0.1, segments: 7, squash: 1.25 });
  };
  moving(b, 'door', [w / 2, split + 0.004, f], leaf(h - split - 0.004, 0.24, true));
  moving(b, 'door', [w / 2, 0.05, f], leaf(split - 0.054, split - 0.24, false));
}

/** Dishwasher with node `door` (hinge below) and a basket of plates. */
export function dishwasher(b: B, o: UnitOptions = {}): void {
  const { w = 0.6, color = WHITE, top = STONE } = o, f = -DEPTH / 2;
  b.collideBox(w, WORKTOP, DEPTH);
  if (unitFar(b, w, color, top)) return;
  b.mat('metal-painted', INOX).at(0, 0.1, 0.025, (c) => shell(c, w, 0.74, DEPTH - 0.05, 0.03)).mat('black').box(w - 0.01, 0.1, DEPTH - 0.12, { z: 0.05, skip: 'tb' });
  b.mat('plastic', '#a9b7bd').box(w - 0.1, 0.02, 0.44, { y: 0.17 }).box(w - 0.1, 0.02, 0.44, { y: 0.48 });
  for (let i = 0; i < 8; i++) b.at({ x: -0.18 + i * 0.05, y: 0.19, z: -0.02, rz: Math.PI / 2 - 0.12 }, (c) => c.mat('white', '#f6f3ea').cylinder(0.11, 0.008, { x: 0.11, segments: 14 }));
  for (let i = 0; i < 5; i++) b.mat('glass', '#dfeaec').cylinder(0.032, 0.1, { x: -0.18 + i * 0.09, y: 0.5, z: -0.12, segments: 10 });
  moving(b, 'door', [0, 0.1, f], (c) => {
    c.mat('white', color).box(w - 0.006, 0.6, 0.03, { z: 0.015, bevel: 0.004 }).box(w - 0.006, 0.13, 0.03, { y: 0.605, z: 0.015, bevel: 0.004 });
    c.mat('black');
    panel(c, 0.16, 0.035, 0, 0.655, -0.001);
    c.mat('led-green');
    panel(c, 0.012, 0.012, 0.12, 0.667, -0.001);
    handle(c, 0.4, 0, 0.585, 0);
  });
  worktop(b, w, top);
}

/** Wall cupboard with doors, lower edge at y = 0: hang it at 1.45 m. `glass` shows the good china. */
export function wallCabinet(b: B, o: UnitOptions & { h?: number; glass?: boolean } = {}): void {
  const { w = 0.8, h = 0.72, color = CREAM, glass = false } = o, d = 0.34, f = -d / 2;
  b.collideBox(w, h, d);
  if (plain(b, ['white', color, w, h, d])) return;
  if (!glass) {
    b.mat('white', color).box(w, h, d - 0.02, { z: 0.01 });
    fronts(b, w, h, Math.max(1, Math.round(w / 0.42)), { tint: color, z: f, frame: true });
    return;
  }
  b.mat('white', color).at(0, 0, 0.01, (c) => shell(c, w, h, d - 0.02));
  board(b, w - 0.04, 0.018, d - 0.06, 0, h / 2, 0.01);
  for (let i = 0; i < 4; i++) b.mat('iznik').at({ x: -w / 2 + 0.14 + i * (w - 0.28) / 3, y: h / 2 + 0.11, z: 0.09, rx: -Math.PI / 2 + 0.2 }, (c) => c.cylinder(0.05, 0.012, { top: 0.09, segments: 14 }));
  for (let i = 0; i < 6; i++) b.mat('white', '#f4f1e8').cylinder(0.03, 0.065, { x: -w / 2 + 0.1 + i * (w - 0.2) / 5, y: 0.02, z: -0.04, top: 0.042, segments: 10 });
  for (const s of [-1, 1]) moving(b, 'door', [s * w / 2, 0, f], (c) => {
    const k = w / 2 - 0.004, x = -s * w / 4;
    c.mat('white', color).box(k, 0.06, 0.02, { x, z: 0.01 }).box(k, 0.06, 0.02, { x, y: h - 0.06, z: 0.01 }).box(0.05, h, 0.02, { x: x - k / 2 + 0.025, z: 0.01 }).box(0.05, h, 0.02, { x: x + k / 2 - 0.025, z: 0.01 });
    c.mat('glass').box(k - 0.1, h - 0.12, 0.004, { x, y: 0.06, z: 0.01 });
    handle(c, 0.12, -s * (w / 2 - 0.03), 0.14, 0, true);
  });
}

/** Open shelf board on brackets with jars and a row of cups; hang it at 1.45 m. */
export function kitchenShelf(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 0.9, seed = 0 } = o;
  if (plain(b, ['wood-light', undefined, w, 0.03, 0.22])) return;
  b.mat('wood-light');
  board(b, w, 0.025, 0.22);
  b.mat('iron-black');
  for (const s of [-1, 1]) b.box(0.02, 0.02, 0.2, { x: s * (w / 2 - 0.12), y: -0.02, z: 0.01 }).box(0.02, 0.16, 0.015, { x: s * (w / 2 - 0.12), y: -0.16, z: 0.1 });
  goodsRow(b, 'jars', w * 0.6, 0.2, 0.15, seed, 0.025, -0.08);
  for (let i = 0; i < 4; i++) b.mat('white', pick(['#d8573b', '#e9e2d0', '#5f8fa3', '#d9a441'], i)).cylinder(0.036, 0.085, { x: w / 2 - 0.05 - i * 0.022, y: 0.025, z: i % 2 ? 0.05 : -0.05, segments: 12 });
}

/** Small free-standing island on wheels with a wooden top, a cut loaf and a knife. */
export function kitchenIsland(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 1.1, color = '#4f6a63' } = o, d = 0.6;
  b.collideBox(w, 0.9, d);
  if (plain(b, ['white', color, w, 0.9, d])) return;
  b.mat('white', color);
  legs4(b, w - 0.06, d - 0.06);
  b.box(w - 0.08, 0.16, d - 0.08, { y: 0.7 }).box(w - 0.08, 0.025, d - 0.08, { y: 0.24 });
  fronts(b, w - 0.12, 0.13, 2, { tint: color, y: 0.715, z: -d / 2 + 0.025, rows: 1, handle: 'none' });
  b.mat('wood-light');
  board(b, w + 0.04, 0.045, d + 0.04, 0, 0.86, 0, 0.008);
  board(b, 0.36, 0.02, 0.24, 0.1, 0.905, 0, 0.005);
  loaf(b, 0.26, 0.06, 0.925, 0.02, 0.2);
  for (let i = 0; i < 3; i++) b.at({ x: 0.22 + i * 0.02, y: 0.926, z: 0.01, rz: -0.6 - i * 0.2 }, (c) => c.mat('food', '#efdcb4').box(0.012, 0.07, 0.085, { bevel: 0.004 }));
  b.mat('metal-painted', '#b2b7ba').box(0.18, 0.003, 0.03, { x: 0.1, y: 0.926, z: -0.09 }).mat('black').box(0.1, 0.018, 0.024, { x: 0.23, y: 0.925, z: -0.09 });
  goodsRow(b, 'bottles', 0.5, 0.35, 0.2, 3, 0.265, -0.1);
  b.mat('metal-painted', '#b2b7ba').cylinder(0.12, 0.16, { x: -w / 2 + 0.22, y: 0.265, segments: 16 });
}
function legs4(b: B, w: number, d: number): void {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.05, 0.8, 0.05, { x: x * w / 2 - x * 0.025, y: 0.06, z: z * d / 2 - z * 0.025 }).cylinder(0.03, 0.06, { x: x * w / 2 - x * 0.025, z: z * d / 2 - z * 0.025, segments: 8 });
}

const look = (seed: number): UnitOptions => ({ color: pick(KITCHENS, seed)[0], top: pick(KITCHENS, seed)[1] });

export const KITCHEN: PropSet = {
  'kitchen-counter': { about: 'base unit with doors and worktop, 0.8 x 0.6 m, stands in a row with the other units', build: (b, { seed }) => kitchenCounter(b, look(seed)), spots: [stand('counter', -0.62, 'cook')], tags: ['kitchen', 'counter'] },
  'kitchen-drawers': { about: 'base unit with four drawers, 0.5 m; node drawer slides to -Z on the cutlery', build: (b, { seed }) => kitchenDrawers(b, look(seed)), tags: ['kitchen', 'counter'] },
  'kitchen-corner': { about: 'corner unit 0.9 x 0.9 m that joins two rows of base units', build: (b, { seed }) => kitchenCorner(b, look(seed)), tags: ['kitchen', 'counter'] },
  'kitchen-sink': { about: 'sink unit 1 m: steel bowl, drainer, curved tap, sponge', build: (b, { seed }) => kitchenSink(b, look(seed)), spots: [stand('sink', -0.62, 'cook', -0.2)], tags: ['kitchen', 'counter', 'water'] },
  cooker: { about: 'cooker 0.6 m: nodes door (tilts about x), rack, light, flame', build: (b) => cooker(b), spots: [stand('stove', -0.65, 'cook'), stand('oven', -1, 'cook')], tags: ['kitchen', 'fire'] },
  'cooker-black': { about: 'black enamel cooker 0.6 m: nodes door, rack, light, flame', build: (b) => cooker(b, { color: '#2b2d31' }), spots: [stand('stove', -0.65, 'cook'), stand('oven', -1, 'cook')], tags: ['kitchen', 'fire'] },
  'extractor-hood': { about: 'steel extractor hood 0.6 m; hang the lower edge at 1.55 m; node light', build: (b) => extractorHood(b), tags: ['kitchen', 'wall', 'light'] },
  fridge: { about: 'fridge and freezer 1.82 m full of food: two nodes door and door2, node light', build: (b, { seed }) => fridge(b, { color: pick([WHITE, INOX, '#d9d2bf'], seed), seed }), spots: [stand('fridge', -0.75, 'pickup')], tags: ['kitchen', 'light'] },
  dishwasher: { about: 'dishwasher under a worktop 0.6 m, node door tilts about x, plates inside', build: (b, { seed }) => dishwasher(b, { top: pick(KITCHENS, seed)[1] }), spots: [stand('counter', -0.9, 'pickup')], tags: ['kitchen', 'counter'] },
  'wall-cabinet': { about: 'wall cupboard 0.8 x 0.72 m, hang it at 1.45 m', build: (b, { seed }) => wallCabinet(b, look(seed)), tags: ['kitchen', 'wall'] },
  'wall-cabinet-glass': { about: 'wall cupboard with glass doors (nodes door, door2) and the good china', build: (b, { seed }) => wallCabinet(b, { ...look(seed), glass: true }), tags: ['kitchen', 'wall'] },
  'kitchen-shelf': { about: 'wooden shelf 0.9 m with jars and mugs, hang it at 1.45 m', build: (b, { seed }) => kitchenShelf(b, { seed }), tags: ['kitchen', 'wall'] },
  'kitchen-island': { about: 'small kitchen island on wheels 1.1 m with a cut loaf', build: (b) => kitchenIsland(b), spots: [stand('counter', -0.62, 'cook')], tags: ['kitchen', 'counter'] },
};
