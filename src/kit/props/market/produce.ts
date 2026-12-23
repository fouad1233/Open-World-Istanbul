import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { chestnut, fish, FOOD, pepper } from './food.ts';
import { DRY, GLAZE, SATIN, TAU, ball, far, flakes, heapY, lump, mound, packed, pick, priceTag, skin } from './shapes.ts';

/** Box for goods. `wood` slats, `plastic` folding crate, `foam` fish box, `card` banana carton. Goods start at `CRATE_FLOOR` below the rim. */
export function crate(b: ModelBuilderApi, o: { w?: number; h?: number; d?: number; kind?: 'wood' | 'plastic' | 'foam' | 'card'; color?: string } = {}): void {
  const { w = 0.5, h = 0.17, d = 0.34, kind = 'wood' } = o, t = kind === 'foam' ? 0.022 : 0.01;
  const color = o.color ?? { wood: '#c79a62', plastic: '#2b2d31', foam: '#f2f4f4', card: '#b98a55' }[kind];
  b.mat(kind === 'wood' ? 'wood-light' : kind === 'card' ? 'paper' : SATIN, color);
  if (b.lod === 2) { b.box(w, h, d, { skip: 'b' }); return; }
  if (!b.detail || kind === 'foam' || kind === 'card') {
    for (const z of [-1, 1]) b.box(w, h, t, { z: (z * (d - t)) / 2, skip: 'b' });
    for (const x of [-1, 1]) b.box(t, h, d - 2 * t, { x: (x * (w - t)) / 2, skip: 'bfk' });
  } else {
    const rows = kind === 'wood' ? 3 : 4, step = h / rows;
    for (let i = 0; i < rows; i++) {
      const y = i * step + step * 0.12, k = step * (kind === 'wood' ? 0.74 : 0.62);
      for (const z of [-1, 1]) b.box(w, k, t, { y, z: (z * (d - t)) / 2 });
      for (const x of [-1, 1]) b.box(t, k, d - 2 * t, { y, x: (x * (w - t)) / 2, skip: 'fk' });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.028, h, 0.028, { x: x * (w / 2 - 0.022), z: z * (d / 2 - 0.022), skip: 'b' });
    if (kind === 'plastic') for (const x of [-0.17, 0.17]) for (const z of [-1, 1]) b.box(0.02, h * 0.96, t * 1.3, { x: x * w * 2, z: (z * (d - t)) / 2, skip: 'b' });
  }
  b.box(w - 2 * t, 0.008, d - 2 * t, { y: 0.004, skip: 'fklrb' });
}

type Spot = (b: ModelBuilderApi, x: number, y: number, z: number, i: number, fine: boolean) => void;
interface Kind { step: number; ground: string; color: string; tag: string; draw: Spot; rows?: number; spice?: boolean }

const fruit = (r: number, colors: readonly string[], o: { squash?: number; mat?: string; top?: string } = {}): Spot => (b, x, y, z, i, fine) => {
  b.mat(o.mat ?? GLAZE, pick(colors, i * 7 + (i % 3)));
  ball(b, r * b.random(0.93, 1.06), { x, y: y - r * 0.25, z, squash: o.squash ?? 0.95, seg: fine ? 8 : 6, rings: fine ? 4 : 2, open: fine ? 0.35 : 0.42 });
  if (o.top && fine) { b.mat(DRY, o.top); b.at({ x: x + b.random(-0.3, 0.3) * r, y: y + r * 0.66, z: z + b.random(-0.3, 0.3) * r }, () => b.ring(4, r * 0.18, () => b.tri([-r * 0.1, 0.002, 0], [0, 0.0005, -r * 0.36], [r * 0.1, 0.002, 0]))); }
};
/** Long things lie side by side and point to the customer. */
const long = (len: number, r: number, colors: readonly string[], o: { cap?: string; thin?: number } = {}): Spot => (b, x, y, z, i, fine) => {
  b.mat(GLAZE, pick(colors, i * 5));
  b.at({ x, y, z, ry: b.random(-0.12, 0.12) }, () => {
    skin(b, fine ? 7 : 5, fine ? 6 : 3, (u, v) => { const f = u * TAU, k = r * Math.sin(Math.min(0.97, v * 0.9 + 0.08) * Math.PI) ** 0.5 * (1 - (o.thin ?? 0.35) * v); return [k * Math.cos(f), k * Math.sin(f), (v - 0.5) * len]; }, true);
    if (o.cap && fine) b.mat(SATIN, o.cap).at({ z: -len / 2, rx: -Math.PI / 2 }, () => b.cone(r * 0.6, r * 1.1, { segments: 6 }));
  });
};
const bunch = (color: string, light: string, r: number): Spot => (b, x, y, z, i, fine) => {
  b.mat('hedge', color); ball(b, r * 0.8, { x, y, z, squash: 0.65, seg: 7, rings: 3, open: 0.45 });
  b.mat(SATIN, i % 2 ? light : color); flakes(b, fine ? 34 : 16, r * 0.62, () => { const f = b.random(0, TAU), a = b.random(0, 1.35), s = Math.sin(a); return [x + r * 0.86 * s * Math.cos(f), y + r * 0.62 * Math.cos(a) + 0.004, z + r * 0.86 * s * Math.sin(f), s * Math.cos(f), Math.cos(a) + 0.35, s * Math.sin(f)]; }, { slim: 0.75, tilt: 0.55 });
};

/** Everything a crate, a sack or a stall can be filled with. */
export const GOODS = {
  tomatoes: { step: 0.07, ground: '#8a1a0c', color: '#d3240f', tag: '45', draw: fruit(0.038, ['#d6200d', '#df2f12', '#c91a0c'], { squash: 0.84, top: '#4f8a2a' }) },
  oranges: { step: 0.076, ground: '#a85208', color: '#f28a12', tag: '40', draw: fruit(0.041, ['#f58a0e', '#f2800a', '#f79a1c'], { mat: SATIN }) },
  lemons: { step: 0.064, ground: '#a88a10', color: '#f4cf1e', tag: '50', draw: fruit(0.034, ['#f7d423', '#f2c81a', '#f5da3a'], { mat: SATIN, squash: 0.9 }) },
  apples: { step: 0.074, ground: '#5f0f12', color: '#b8172a', tag: '55', draw: fruit(0.04, ['#b9142a', '#c42a2a', '#a50f24', '#cf5a30'], { squash: 0.9, top: '#5a3a1c' }) },
  'green-apples': { step: 0.074, ground: '#4a6a14', color: '#9ac23a', tag: '60', draw: fruit(0.04, ['#9cc63c', '#8fbc34', '#aed04a'], { squash: 0.9, top: '#5a3a1c' }) },
  peaches: { step: 0.072, ground: '#9a4a24', color: '#ee8f50', tag: '70', draw: fruit(0.039, ['#f0964f', '#e4683c', '#f3a860'], { mat: DRY }) },
  pomegranates: { step: 0.09, ground: '#5a0f18', color: '#b3202c', tag: '65', draw: (b, x, y, z, i, fine) => { fruit(0.05, ['#b51f2c', '#c23a34', '#a3182a'], { mat: SATIN })(b, x, y, z, i, fine); if (fine) b.mat(SATIN, '#c4502f').at({ x, y: y + 0.033, z }, () => b.cylinder(0.009, 0.013, { top: 0.014, caps: false, segments: 6 })); } },
  onions: { step: 0.072, ground: '#7a4a1c', color: '#c98a3c', tag: '20', draw: fruit(0.038, ['#c98a3a', '#d59a4a', '#b9762c'], { mat: SATIN, top: '#e0c08a' }) },
  potatoes: { step: 0.078, ground: '#6a4a26', color: '#c09a5c', tag: '25', draw: (b, x, y, z, i, fine) => { b.mat(DRY, pick(['#c39c5e', '#b58c4e', '#cda86c'], i)); b.at({ x, y: y - 0.02, z, ry: i * 1.3 }, () => lump(b, 0.095, 0.05, 0.066, { rough: 0.07, seg: fine ? 8 : 6, rings: fine ? 4 : 2 })); } },
  aubergines: { step: 0.062, ground: '#1f0f20', color: '#3b1734', tag: '45', rows: 2, draw: long(0.17, 0.031, ['#35132f', '#42183a', '#2c1028'], { cap: '#4f7a2a', thin: -0.5 }) },
  cucumbers: { step: 0.04, ground: '#17380f', color: '#3a7a24', tag: '35', rows: 2, draw: long(0.16, 0.021, ['#3a7d24', '#2f6b1c', '#468a2c'], { thin: 0.1 }) },
  peppers: { step: 0.034, ground: '#1f4a10', color: '#4f9a24', tag: '60', rows: 2, draw: (b, x, y, z, i, fine) => { if (fine) b.at({ x, y: y - 0.004, z, ry: b.random(-0.2, 0.2), s: 1.4 }, () => pepper(b, 0, 0, 0.115, pick(['#4f9a24', '#5fae2c', '#418a1c'], i))); else long(0.16, 0.017, ['#4f9a24', '#5fae2c'], { thin: 0.7 })(b, x, y, z, i, fine); } },
  'red-peppers': { step: 0.056, ground: '#5a0f0c', color: '#c4200f', tag: '70', rows: 2, draw: long(0.16, 0.029, ['#c71f0f', '#b5180c', '#d63216'], { cap: '#4f7a2a', thin: 0.6 }) },
  carrots: { step: 0.042, ground: '#8a3a08', color: '#ea7414', tag: '30', rows: 2, draw: long(0.17, 0.021, ['#ec7716', '#e0690e', '#f28a2a'], { cap: '#4f8a2a', thin: 0.65 }) },
  watermelons: { step: 0.25, ground: '#16300f', color: '#2c5a20', tag: '15', draw: (b, x, y, z, i, fine) => watermelon(b, 0.125, { x, y: y + 0.02, z, ry: i * 1.7, fine }) },
  strawberries: { step: 0.044, ground: '#7a0f12', color: '#d41f26', tag: '120', draw: (b, x, y, z, i, fine) => { b.mat(GLAZE, pick(['#d81f26', '#c8141f', '#e2333a'], i)); ball(b, 0.025, { x, y: y - 0.004, z, squash: 1.05, seg: 6, rings: fine ? 3 : 2, open: 0.42 }); if (i % 2) { b.mat(DRY, '#4f9a2c'); flakes(b, 2, 0.024, () => [x + 0.006, y + 0.018, z], { slim: 0.5 }); } } },
  cherries: { step: 0.04, ground: '#3a060c', color: '#7a0c1a', tag: '150', draw: (b, x, y, z, i) => fruit(0.022, ['#7d0b1a', '#940f1f', '#650916'])(b, x, y, z, i, false) },
  grapes: { step: 0.13, ground: '#5a7a24', color: '#a9c24a', tag: '80', draw: (b, x, y, z, i, fine) => { const c = i % 2 ? ['#a8c44c', '#b8d060'] : ['#4a1a3a', '#5a2348']; for (let k = 0; k < (fine ? 13 : 7); k++) { const v = b.random(), r = 0.045 * (1 - v * 0.7), f = b.random(0, TAU), q = b.random(0, 1) ** 0.5; b.mat(GLAZE, c[k % 2]!); ball(b, fine ? 0.0155 : 0.02, { x: x + r * q * Math.cos(f), y: y + 0.022 * (1 - q * q) + 0.004, z: z + (0.5 - v) * 0.12 + r * 0.3 * Math.sin(f), seg: 6, rings: fine ? 3 : 2, open: 0.4 }); } } },
  bananas: { step: 0.17, ground: '#a8861c', color: '#f3cf36', tag: '75', draw: (b, x, y, z, i) => b.at({ x, y: y + 0.03, z, ry: i * 0.4 - 0.6 }, () => bananaHand(b)) },
  lettuce: { step: 0.15, ground: '#2f5a14', color: '#7fb83a', tag: '30', draw: bunch('#5f9a2c', '#9acb52', 0.085) },
  parsley: { step: 0.1, ground: '#1c4a10', color: '#2f7a1c', tag: '15', draw: bunch('#2a701a', '#43962a', 0.058) },
  spinach: { step: 0.11, ground: '#143a0c', color: '#235f18', tag: '40', draw: bunch('#1f5a16', '#2f7a22', 0.064) },
  olives: { step: 0.026, ground: '#17101a', color: '#2a1c2a', tag: '180', draw: fruit(0.0145, ['#2a1b2a', '#1c131f', '#3a2436'], { squash: 0.85 }) },
  'green-olives': { step: 0.026, ground: '#4a5414', color: '#8a9a34', tag: '170', draw: fruit(0.0145, ['#8c9b35', '#7a8828', '#9cab48'], { squash: 0.85 }) },
  chestnuts: { step: 0.036, ground: '#2c1208', color: '#5a2912', tag: '250', draw: (b, x, y, z, i) => chestnut(b, { x, y: y - 0.008, z, ry: i * 1.9 }) },
  hazelnuts: { step: 0.026, ground: '#6a3a18', color: '#a8682f', tag: '320', draw: fruit(0.0135, ['#a9672e', '#b87a3c', '#96561f'], { mat: SATIN }) },
  apricots: { step: 0.034, ground: '#9a4a0c', color: '#ea9524', tag: '280', draw: fruit(0.019, ['#ed9826', '#e0831a', '#f3a93c'], { squash: 0.55 }) },
  dates: { step: 0.034, ground: '#2a1206', color: '#5f3014', tag: '260', draw: fruit(0.018, ['#5f3013', '#75401c', '#4a220c'], { squash: 0.6 }) },
  eggs: { step: 0.05, ground: '#a89a80', color: '#d9a878', tag: '90', draw: fruit(0.022, ['#dcae80', '#e6bd92', '#d29f6c'], { squash: 1.2, mat: SATIN }) },
  'red-pepper-flakes': { step: 0, ground: '#a8200c', color: '#b8260f', tag: '220', spice: true, draw: () => {} },
  turmeric: { step: 0, ground: '#e0a010', color: '#e6a814', tag: '240', spice: true, draw: () => {} },
  sumac: { step: 0, ground: '#6a1426', color: '#761a2c', tag: '230', spice: true, draw: () => {} },
  cumin: { step: 0, ground: '#a8803c', color: '#b48a44', tag: '200', spice: true, draw: () => {} },
  mint: { step: 0, ground: '#4a6a34', color: '#55763c', tag: '190', spice: true, draw: () => {} },
  'black-pepper': { step: 0, ground: '#2f2923', color: '#3a332c', tag: '300', spice: true, draw: () => {} },
  bulgur: { step: 0, ground: '#c99a4c', color: '#d4a75a', tag: '45', spice: true, draw: () => {} },
  lentils: { step: 0, ground: '#dc6a24', color: '#e5752c', tag: '60', spice: true, draw: () => {} },
  'white-beans': { step: 0, ground: '#efe6d0', color: '#f4ecd8', tag: '75', spice: true, draw: () => {} },
  tea: { step: 0, ground: '#231711', color: '#2c1d15', tag: '260', spice: true, draw: () => {} },
} satisfies Record<string, Kind>;
export type Goods = keyof typeof GOODS;

/** Heap of one kind of goods over a w x d field with its foot at y = 0; `h` = height in the middle. `fine` false for stalls with many heaps. */
export function heap(b: ModelBuilderApi, kind: Goods, w: number, d: number, h: number, o: { fine?: boolean } = {}): void {
  const g: Kind = GOODS[kind], fine = (o.fine ?? true) && b.detail;
  b.mat(g.spice ? DRY : SATIN, b.detail && !g.spice ? g.ground : g.color);
  mound(b, w, d, h);
  if (!b.detail) return;
  if (g.spice) { for (const k of [0.72, 1.3]) { b.mat(DRY, shade(g.color, k)); flakes(b, fine ? 40 : 14, 0.012, () => { const x = b.random(-0.46, 0.46) * w, z = b.random(-0.46, 0.46) * d; return [x, heapY(w, d, h, x, z) + 0.001, z]; }, { slim: 0.8, tilt: 0.3 }); } return; }
  // Small things of a whole stall: spots of light and shade on the heap instead of balls.
  if (!fine && g.step < 0.045 && !g.rows) { for (const [k, n] of [[0.7, 50], [1.05, 60], [1.4, 40]] as const) { b.mat(GLAZE, shade(g.color, k)); flakes(b, n, g.step * 1.15, () => { const x = b.random(-0.47, 0.47) * w, z = b.random(-0.47, 0.47) * d; return [x, heapY(w, d, h, x, z) + 0.003, z]; }, { slim: 0.8, tilt: 0.45 }); } return; }
  if (g.rows) { const n = Math.max(1, Math.floor(w / g.step)); for (let r = 0; r < g.rows; r++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w, z = ((r + 0.5) / g.rows - 0.5) * d; g.draw(b, x, heapY(w, d, h, x, z) + (i % 2) * g.step * 0.12, z, i + r * n, fine); } return; }
  packed(b, w, d, h, g.step * (fine || g.step > 0.12 ? 1 : 1.2), (x, y, z, i) => g.draw(b, x, y, z, i, fine));
}

/** Colour times a factor. */
export function shade(color: string, k: number): string {
  return `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(color.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;
}

/** Crate full of one kind of goods, with a price card. */
export function fullCrate(b: ModelBuilderApi, goods: Goods, o: { w?: number; h?: number; d?: number; kind?: 'wood' | 'plastic' | 'foam' | 'card'; color?: string; price?: boolean; fine?: boolean } = {}): void {
  const { w = 0.5, h = 0.17, d = 0.34, price = true } = o;
  crate(b, { ...o, w, h, d });
  b.at(0, h - 0.035, 0, () => heap(b, goods, w - 0.025, d - 0.025, 0.06, o));
  if (price && o.fine !== false) priceTag(b, `${GOODS[goods].tag} TL`, w * 0.22, h, d * 0.28);
}

/** Open sack with a rolled rim, full of spice, nuts or pulses. */
export function sack(b: ModelBuilderApi, goods: Goods, o: { r?: number; h?: number; fine?: boolean; price?: boolean } = {}): void {
  const { r = 0.2, h = 0.42, fine, price = true } = o;
  b.mat('fabric', '#cdb387');
  b.lathe([[0, 0], [r * 0.86, 0], [r * 1.04, h * 0.25], [r * 0.99, h * 0.7], [r * 0.94, h * 0.88], [r * 1.05, h * 0.92], [r * 1.07, h * 0.98], [r * 0.96, h], [r * 0.88, h * 0.96]], { segments: 14, caps: false });
  b.at({ y: h * 0.93, s: [1, 1, 1] }, () => {
    const g: Kind = GOODS[goods];
    b.mat(g.spice ? DRY : SATIN, b.detail && !g.spice ? g.ground : g.color).cone(r * 0.92, r * 0.42, { segments: 14 });
    if (!b.detail) return;
    const on = (q: number, f: number): Vec3 => [q * Math.cos(f), r * 0.42 * (1 - q / (r * 0.92)), q * Math.sin(f)];
    if (g.spice) for (const k of [0.72, 1.3]) { b.mat(DRY, shade(g.color, k)); flakes(b, 34, 0.012, () => { const q = r * 0.9 * Math.sqrt(b.random()), f = b.random(0, TAU), p = on(q, f); return [p[0], p[1] + 0.001, p[2], Math.cos(f) * 0.4, 1, Math.sin(f) * 0.4]; }, { slim: 0.8, tilt: 0.25 }); }
    else for (let i = 0, n = fine === false ? 26 : 70; i < n; i++) { const [x, y, z] = on(r * 0.86 * Math.sqrt((i + 0.5) / n), i * 2.4); g.draw(b, x, y + 0.004, z, i, false); }
  });
  if (price) priceTag(b, `${GOODS[goods].tag} TL`, 0, h + r * 0.2, r * 0.2);
}

/** Striped watermelon; `y` is its middle. */
export function watermelon(b: ModelBuilderApi, r = 0.13, o: { x?: number; y?: number; z?: number; ry?: number; fine?: boolean } = {}): void {
  const { x = 0, y = r, z = 0, ry = 0, fine = b.detail } = o, n = fine ? 9 : 7;
  b.at({ x, y, z, ry, rz: 0.5 }, () => {
    b.mat(GLAZE, '#24521a'); ball(b, r, { seg: fine ? 14 : 8, rings: fine ? 7 : 4, squash: 1.1 });
    b.mat(GLAZE, '#86ab52');
    if (b.detail) b.ring(n, 0, (_, i) => skin(b, 1, fine ? 7 : 4, (u, v) => { const a = 0.2 + v * 2.74, w = (fine ? 0.2 : 0.22) * (1 + (fine ? 0.35 * Math.sin(v * 19 + i) : 0)) * Math.sin(a), f = (u - 0.5) * w - 1.5708, q = r * 1.006 * Math.sin(a); return [q * Math.cos(f), r * 1.107 * Math.cos(a), q * Math.sin(f)]; }));
  });
}

/** Five bananas on one stem. */
export function bananaHand(b: ModelBuilderApi, n = 5): void {
  for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * 0.027, ry: (i - (n - 1) / 2) * 0.13 }, () => banana(b));
  b.mat(SATIN, '#6a5a1c').box(0.06, 0.018, 0.022, { y: -0.012, z: -0.078 });
}

/** One banana along z, bowed upwards. */
export function banana(b: ModelBuilderApi): void {
  b.mat(SATIN, '#f5cf32');
  const nv = b.detail ? 6 : 3;
  skin(b, 6, nv, (u, v) => { const f = u * TAU, k = 0.0165 * Math.sin(Math.min(0.94, v * 0.84 + 0.1) * Math.PI) ** 0.5; return [k * Math.cos(f), k * Math.sin(f) + 0.03 * Math.sin(v * Math.PI) - 0.012, (v - 0.5) * 0.17]; }, true);
  if (b.detail) b.mat(SATIN, '#4a3a14').box(0.007, 0.007, 0.014, { y: -0.01, z: 0.088 }).box(0.008, 0.008, 0.02, { y: -0.012, z: -0.09 });
}

/** Fan of fish on a round red tray with ice and leaves, as the fishmongers of the Bosphorus lay them. Fish are instanced. */
export function fishTray(b: ModelBuilderApi, o: { r?: number; species?: 'bonito' | 'bream' | 'mullet' | 'anchovy' } = {}): void {
  const { r = 0.42, species = 'bonito' } = o, [len, n, back, belly] = ({ bonito: [0.36, 13, '#2f5672', '#d8e2e6'], bream: [0.27, 18, '#7a858c', '#e2e4e0'], mullet: [0.17, 18, '#cf5a48', '#f0b9a0'], anchovy: [0.13, 22, '#3a5a78', '#dfe8ea'] } as const)[species];
  b.mat(SATIN, '#c3161c').lathe([[0, 0], [r * 0.96, 0], [r, 0.045], [r * 0.985, 0.047], [r * 0.93, 0.014], [0, 0.014]], { segments: 28, caps: false });
  if (b.lod === 2) return;
  if (!b.detail) { b.mat(GLAZE, back).cone(r * 0.9, 0.05, { y: 0.012, segments: 12 }); return; }
  b.mat(GLAZE, '#eef6fa').cylinder(r * 0.5, 0.022, { y: 0.012, top: r * 0.4, segments: 14 });
  const rings = species === 'bonito' || species === 'bream' ? 1 : 2, spots = [];
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const f = ((i + k / 2) / n) * TAU, q = r * 0.9 - len * (0.5 + k * 0.72); spots.push({ x: -q * Math.sin(f), y: 0.017 + (i % 2) * 0.008 + k * 0.02, z: -q * Math.cos(f), ry: f + Math.PI / 2 + 0.25 }); }
  b.instances(spots, () => fish(b, len, { back, belly, fine: false }));
  b.mat(DRY, '#3a8a24'); flakes(b, 60, 0.05, () => { const f = b.random(0, TAU), q = r * 0.24 * Math.sqrt(b.random()); return [q * Math.cos(f), b.random(0.04, 0.075), q * Math.sin(f)]; }, { slim: 0.6, tilt: 0.7 });
  b.mat(GLAZE, FOOD.lemon); b.ring(4, r * 0.15, () => ball(b, 0.027, { y: 0.078, seg: 8, rings: 4 }));
}

const CRATES: readonly Goods[] = ['tomatoes', 'aubergines', 'peppers', 'red-peppers', 'cucumbers', 'carrots', 'onions', 'potatoes', 'lemons', 'oranges', 'apples', 'green-apples', 'peaches', 'pomegranates', 'strawberries', 'cherries', 'grapes', 'bananas', 'lettuce', 'parsley'];
const SACKS: readonly Goods[] = ['red-pepper-flakes', 'turmeric', 'sumac', 'mint', 'bulgur', 'lentils', 'hazelnuts', 'olives'];
const PLACE = { mass: 9, breaksAt: 3, tags: ['market', 'food'] } as const;
const small = (b: ModelBuilderApi, w: number, h: number, d: number, color: string, draw: () => void): void => { if (!far(b, w, h, d, color)) { draw(); b.collideBox(w, h, d); } };

/** Crates, sacks and heaps by id. */
export const PRODUCE: PropSet = {
  ...Object.fromEntries(CRATES.map((g, i): [string, PropDef] => [`crate-${g}`, { about: `crate of ${g.replace('-', ' ')} with a price card, 0.5 m`, build: (b) => small(b, 0.5, 0.2, 0.34, GOODS[g].color, () => fullCrate(b, g, { kind: i % 3 === 1 ? 'plastic' : 'wood' })), ...PLACE }])),
  ...Object.fromEntries(SACKS.map((g): [string, PropDef] => [`sack-${g}`, { about: `open sack of ${g.replaceAll('-', ' ')}, 0.5 m high`, build: (b) => small(b, 0.38, 0.48, 0.38, '#cdb387', () => sack(b, g)), mass: 25, breaksAt: 4, tags: ['market', 'food'] }])),
  'crate-empty': { about: 'empty wooden fruit crate', build: (b) => small(b, 0.5, 0.17, 0.34, '#c79a62', () => crate(b)), mass: 1.5, breaksAt: 1, tags: ['market'] },
  'crate-stack': { about: 'stack of empty crates, 1 m high', build: (b, { seed }) => small(b, 0.52, 1.02, 0.36, '#b88a55', () => { for (let i = 0; i < 6; i++) b.at({ y: i * 0.17, ry: b.random(-0.06, 0.06) }, () => crate(b, { kind: (seed + i) % 3 ? 'wood' : 'plastic', color: (seed + i) % 3 ? undefined : pick(['#1f6a3a', '#2b2d31', '#1f4f9a'], i) })); }), mass: 10, breaksAt: 2, tags: ['market'] },
  'melon-pile': { about: 'heap of watermelons on straw with one cut open, 1.6 m wide', build: (b) => small(b, 1.5, 0.5, 1, '#2c5a20', () => melonPile(b)), mass: 120, breaksAt: 6, tags: ['market', 'food'] },
  'fish-tray': { about: 'red round tray with fish in a fan on ice, 0.84 m', build: (b, { seed }) => fishTray(b, { species: pick(['bonito', 'bream', 'mullet', 'anchovy'], seed) }), mass: 9, tags: ['market', 'food'] },
  'fish-box': { about: 'foam box of small fish on ice', build: (b) => small(b, 0.56, 0.16, 0.36, '#e8eef0', () => { crate(b, { w: 0.56, d: 0.36, h: 0.15, kind: 'foam' }); b.mat(GLAZE, '#e6f1f6').box(0.51, 0.115, 0.31, { skip: 'b' }); if (b.detail) for (let i = 0; i < 20; i++) b.at({ x: ((i % 5) - 2) * 0.095, y: 0.116 + (i % 3) * 0.004, z: (Math.floor(i / 5) - 1.5) * 0.072, ry: b.random(-0.3, 0.3) + (i % 2) * 3.1 }, () => fish(b, 0.15, { fine: false })); }), mass: 10, breaksAt: 2, tags: ['market', 'food'] },
};

/** Pyramid of watermelons with one cut half in front. */
export function melonPile(b: ModelBuilderApi): void {
  b.mat('carpet', '#d6bb6a').box(1.5, 0.03, 0.95, { skip: 'b' });
  for (let l = 0; l < 3; l++) for (let r = 0; r < 3 - l; r++) for (let c = 0; c < 5 - l; c++) watermelon(b, 0.128, { x: (c - (4 - l) / 2) * 0.265, y: 0.155 + l * 0.2, z: (r - (2 - l) / 2) * 0.265 + 0.06, ry: c * 1.3 + r * 2 + l, fine: false });
  b.at({ x: 0.15, y: 0.14, z: -0.36, rx: -1.05 }, () => melonHalf(b));
  priceTag(b, '15 TL', -0.3, 0.42, -0.24, { w: 0.24 });
}

/** Half a watermelon, cut side up. */
export function melonHalf(b: ModelBuilderApi, r = 0.13): void {
  b.at({ rx: Math.PI }, () => { b.mat(GLAZE, '#2a5a1e'); b.dome(r, { segments: 16 }); });
  b.mat(GLAZE, '#e9f2d0').cylinder(r * 0.995, 0.001, { segments: 20 }).mat(GLAZE, '#e02a35').cylinder(r * 0.9, 0.003, { segments: 20 });
  if (b.detail) { b.mat(GLAZE, '#1c1210'); flakes(b, 26, 0.013, () => { const f = b.random(0, TAU), q = r * b.random(0.35, 0.74); return [q * Math.cos(f), 0.0036, q * Math.sin(f)]; }, { slim: 0.55, tilt: 0.05 }); }
}
