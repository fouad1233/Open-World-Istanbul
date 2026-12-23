import type { Vec2 } from '@contracts';
import { type B, dice, plain, turned } from './parts.ts';

/** What can fill a shelf. */
export type Goods = 'packets' | 'tins' | 'bottles' | 'drinks' | 'jars' | 'bags' | 'cleaning' | 'medicine' | 'books' | 'toys' | 'folded' | 'shoes' | 'paint' | 'ceramics' | 'dairy' | 'gadgets';

const BRIGHT = ['#c8352b', '#e7b52c', '#2d6fb0', '#3f8f4e', '#e8e2d2', '#d8742a', '#7b4a9c', '#1f8f94', '#b8294f', '#f2efe6'];
const CLOTH = ['#2f3f57', '#8c8f92', '#e9e5db', '#6f2f35', '#54664b', '#c4a985', '#22252b', '#9cb0bf'];
const SPINES = ['#7b2f2a', '#2c4660', '#d8cba6', '#3f5a44', '#a6762f', '#23262b', '#b9b2a2', '#8f4b5f', '#cf9b3a', '#5f7f8d'];
const DRINK = ['#7a1d14', '#d8761e', '#cfe3e6', '#2f7a3c', '#e8d14a', '#3a1a12', '#e9e6dc', '#c22f3f'];

/** Bottle, `r` wide and `h` high. */
export function bottle(b: B, r: number, h: number, x: number, y: number, z: number, tint: string, cap: string, label?: string): void {
  b.mat('plastic', tint);
  turned(b, [[r, 0], [r, h * 0.62], [r * 0.38, h * 0.84], [r * 0.34, h * 0.93]], x, y, z, 8);
  b.tint(cap).cylinder(r * 0.42, h * 0.08, { x, y: y + h * 0.92, z, segments: 6 });
  if (label) b.tint(label).cylinder(r * 1.03, h * 0.24, { x, y: y + h * 0.24, z, segments: 8, caps: false });
}

/** Box with a printed front. */
export function packet(b: B, w: number, h: number, d: number, x: number, y: number, z: number, tint: string, label: string): void {
  b.mat('plastic', tint).box(w, h, d, { x, y, z, skip: 'kb' });
  b.tint(label).box(w * 0.72, h * 0.3, 0.001, { x, y: y + h * 0.48, z: z - d / 2 - 0.001, skip: 'tblrk' });
}

/** Tin or jar with a printed band. */
export function tin(b: B, r: number, h: number, x: number, y: number, z: number, tint: string, lid: string, mat = 'plastic'): void {
  b.mat(mat, tint).cylinder(r, h * 0.88, { x, y, z, segments: 9 }).mat('metal-painted', lid).cylinder(r * 1.02, h * 0.12, { x, y: y + h * 0.88, z, segments: 9 });
}

/** One of the goods with its foot at (x, y), its front at `z`. */
type Draw = (b: B, x: number, y: number, z: number, w: number, h: number, d: number, tint: string, label: string, roll: number) => void;

/** `w`, `h` = range of width and height of one piece, `tints` = its colours. */
const KINDS: Record<Goods, { w: Vec2; h: Vec2; tints: readonly string[]; each?: boolean; draw: Draw }> = {
  packets: { w: [0.09, 0.17], h: [0.15, 0.26], tints: BRIGHT, draw: (b, x, y, z, w, h, d, t, l) => packet(b, w - 0.006, h, d, x, y, z + d / 2, t, l) },
  medicine: { w: [0.05, 0.11], h: [0.05, 0.11], tints: ['#f4f4f2', '#e9eef0', '#dfeae2', '#f1ece0', '#dbe6f0'], draw: (b, x, y, z, w, h, d, t, l) => packet(b, w - 0.005, h, d, x, y, z + d / 2, t, l) },
  gadgets: { w: [0.12, 0.2], h: [0.12, 0.2], tints: ['#f1f1ef', '#23262b', '#2c5b8f', '#e4e6e8'], draw: (b, x, y, z, w, h, d, t, l) => packet(b, w - 0.01, h, d, x, y, z + d / 2, t, l) },
  tins: { w: [0.08, 0.11], h: [0.09, 0.14], tints: BRIGHT, draw: (b, x, y, z, w, h, _d, t) => tin(b, w * 0.46, h, x, y, z + w / 2, t, '#c9ccce') },
  jars: { w: [0.08, 0.1], h: [0.11, 0.15], tints: ['#c07a1c', '#7c1f22', '#8c9a3f', '#d9a441', '#4b1f2c', '#b8421f'], draw: (b, x, y, z, w, h, _d, t, l) => tin(b, w * 0.45, h, x, y, z + w / 2, t, l) },
  paint: { w: [0.17, 0.2], h: [0.19, 0.23], tints: ['#f2f2ee', '#e9ecef'], draw: (b, x, y, z, w, h, _d, t, l) => { tin(b, w * 0.46, h, x, y, z + w / 2, t, '#b9bec2'); b.mat('plastic', l).cylinder(w * 0.468, h * 0.36, { x, y: y + h * 0.26, z: z + w / 2, segments: 9, caps: false }); } },
  bottles: { w: [0.075, 0.09], h: [0.26, 0.31], tints: ['#c9a227', '#5f7a35', '#6b1f22', '#d8c78f', '#3d4d2a'], draw: (b, x, y, z, w, h, _d, t, l) => bottle(b, w * 0.44, h, x, y, z + w / 2, t, '#e8e2d2', l) },
  drinks: { w: [0.07, 0.08], h: [0.21, 0.25], tints: DRINK, draw: (b, x, y, z, w, h, _d, t, l) => bottle(b, w * 0.45, h, x, y, z + w / 2, t, '#c9352b', l) },
  cleaning: { w: [0.1, 0.14], h: [0.23, 0.31], tints: ['#2f7fc4', '#f0f0ec', '#e2552e', '#46a35a', '#d8459a', '#f1c831'], draw: (b, x, y, z, w, h, _d, t, l) => { b.mat('plastic', t).box(w * 0.86, h * 0.76, 0.07, { x, y, z: z + 0.04, bevel: 0.015, skip: 'b' }).cylinder(w * 0.16, h * 0.2, { x: x + w * 0.2, y: y + h * 0.76, z: z + 0.04, segments: 6 }); b.tint(l).box(w * 0.6, h * 0.34, 0.001, { x, y: y + h * 0.2, z: z + 0.004, skip: 'tblrk' }); } },
  dairy: { w: [0.1, 0.13], h: [0.09, 0.15], tints: ['#f4f4f0', '#dceaf4', '#f3efe0'], draw: (b, x, y, z, w, h, _d, t, l) => { b.mat('plastic', t).cylinder(w * 0.38, h, { x, y, z: z + w / 2, top: w * 0.46, segments: 9 }); b.tint(l).cylinder(w * 0.42, h * 0.4, { x, y: y + h * 0.25, z: z + w / 2, top: w * 0.445, segments: 9, caps: false }); } },
  bags: { w: [0.13, 0.19], h: [0.17, 0.26], tints: BRIGHT, draw: (b, x, y, z, w, h, _d, t, l, roll) => b.at({ x, y, z: z + 0.05, rx: 0.06, rz: (roll - 0.5) * 0.1 }, (c) => { c.mat('plastic', t).box(w * 0.94, h, 0.075, { taper: [0.9, 0.15], bevel: 0.012, skip: 'b' }); c.tint(l).at({ y: h * 0.42, z: -0.031, rx: 0.12 }, () => c.box(w * 0.6, h * 0.28, 0.001, { skip: 'tblrk' })); }) },
  books: { w: [0.018, 0.045], h: [0.17, 0.25], tints: SPINES, each: true, draw: (b, x, y, z, w, h, d, t, l, roll) => { b.mat('paper', t).box(w - 0.001, h, d * 0.8, { x, y, z: z + d * 0.4 + 0.01, skip: 'kb' }); if (roll > 0.45) b.tint(l).box(w * 0.7, 0.03, 0.001, { x, y: y + h * 0.7, z: z + 0.009, skip: 'tblrk' }); } },
  folded: { w: [0.26, 0.32], h: [0.14, 0.24], tints: CLOTH, each: true, draw: (b, x, y, z, w, h, d, t, _l, roll) => { for (let k = 0, n = Math.round(h / 0.045); k < n; k++) b.mat('fabric', k % 3 === 2 && roll > 0.5 ? CLOTH[(k + Math.floor(roll * 8)) % 8] : t).box(w * 0.88 - (k % 2) * 0.012, 0.04, d * 0.8, { x: x + (k % 3) * 0.004, y: y + k * 0.043, z: z + d * 0.42 + 0.01, bevel: 0.012, skip: 'kb' }); } },
  shoes: { w: [0.22, 0.27], h: [0.1, 0.12], tints: ['#26211f', '#6b4227', '#e8e6e0', '#8f2a2a', '#3a4a63', '#b58a5a'], each: true, draw: (b, x, y, z, _w, _h, _d, t, _l, roll) => { for (const s of [-1, 1]) shoe(b, x + s * 0.052, y, z + 0.15, t, roll > 0.6); } },
  toys: { w: [0.18, 0.26], h: [0.17, 0.27], tints: BRIGHT, each: true, draw: (b, x, y, z, w, h, d, t, l, roll) => (roll < 0.3 ? teddy(b, h, x, y, z + 0.09, ['#b98550', '#e6d4bc', '#c98fa5'][Math.floor(roll * 10)]!) : roll < 0.42 ? void b.mat('plastic', t).sphere(h * 0.42, { x, y, z: z + 0.11, segments: 12 }) : packet(b, w * 0.9, h, d * 0.8, x, y, z + d * 0.4, t, l)) },
  ceramics: { w: [0.17, 0.24], h: [0.15, 0.26], tints: ['#ffffff'], each: true, draw: (b, x, y, z, w, h, _d, _t, _l, roll) => { b.mat('iznik'); if (roll < 0.5) b.at({ x, y: y + w * 0.44, z: z + 0.1, rx: Math.PI / 2 - 0.2 }, (c) => c.lathe([[w * 0.2, 0], [w * 0.45, 0.02], [w * 0.44, 0.026], [0, 0.008]].map(([r, v]): Vec2 => [r!, -v!]).reverse(), { segments: 16 })); else turned(b, [[h * 0.15, 0], [h * 0.3, h * 0.35], [h * 0.12, h * 0.75], [h * 0.17, h]], x, y, z + 0.1, 12); } },
};

function shoe(b: B, x: number, y: number, z: number, tint: string, boot: boolean): void {
  b.mat('rubber').box(0.085, 0.015, 0.25, { x, y, z, skip: 'b' }).mat('leather', tint).box(0.08, 0.045, 0.13, { x, y: y + 0.015, z: z - 0.055, bevel: 0.018, skip: 'b' }).box(0.075, boot ? 0.2 : 0.075, 0.11, { x, y: y + 0.015, z: z + 0.06, taper: 0.8, bevel: 0.01, skip: 'b' });
}

/** Sitting teddy bear, `h` high. */
export function teddy(b: B, h: number, x: number, y: number, z: number, tint: string): void {
  b.at({ x, y, z, s: h }, (c) => {
    c.mat('fabric', tint).sphere(0.27, { segments: 8, squash: 1.1 }).sphere(0.22, { y: 0.52, segments: 8 });
    for (const s of [-1, 1]) c.sphere(0.08, { x: s * 0.17, y: 0.86, segments: 6 }).sphere(0.1, { x: s * 0.2, z: -0.25, segments: 6 }).sphere(0.09, { x: s * 0.27, y: 0.25, z: -0.1, segments: 6 });
    c.tint('#e8d8c0').sphere(0.09, { y: 0.55, z: -0.18, segments: 6 }).mat('black').sphere(0.03, { y: 0.63, z: -0.26, segments: 6 });
  });
}

/** Row of goods on a shelf: fronts at `z`, left to right over `w`, never higher than `h`. Two or more of a kind stand together, as in a shop. */
export function goodsRow(b: B, kind: Goods, w: number, h: number, depth: number, seed: number, y = 0, z = 0): void {
  const k = KINDS[kind], roll = dice(seed), pickFrom = (list: readonly string[]): string => list[Math.floor(roll() * list.length)]!;
  if (!b.detail) {
    if (b.lod === 1) for (let i = 0; i < 4; i++) b.mat('plastic', pickFrom(k.tints)).box(w / 4 - 0.01, Math.min(h, k.h[1]) * 0.8, depth * 0.7, { x: w * ((i + 0.5) / 4 - 0.5), y, z: z + depth * 0.4, skip: 'kb' });
    return;
  }
  let x = -w / 2;
  while (x < w / 2 - k.w[0]) {
    const pw = k.w[0] + roll() * (k.w[1] - k.w[0]), ph = Math.min(h - 0.015, k.h[0] + roll() * (k.h[1] - k.h[0]));
    const tint = pickFrom(k.tints), label = pickFrom(BRIGHT);
    for (let n = k.each ? 1 : 2 + Math.floor(roll() * 3); n > 0 && x + pw <= w / 2; n--) {
      k.draw(b, x + pw / 2, y, z + roll() * 0.012, pw, ph, depth, tint, label, roll());
      x += pw + (k.each ? 0 : 0.004);
    }
    if (x + pw > w / 2) break;
  }
}

/** Heap of round fruit or vegetables on a w x d field, `rise` high in the middle. */
export function heap(b: B, w: number, d: number, r: number, tints: readonly string[], seed: number, o: { rise?: number; squash?: number; y?: number; x?: number; z?: number } = {}): void {
  const { rise = r * 2, squash = 1, x = 0, y = 0, z = 0 } = o, roll = dice(seed);
  if (plain(b, ['food', tints[0], w * 0.9, rise, d * 0.9, x, y, z])) return;
  // Small things are a rough mound with single pieces on it, large ones lie side by side.
  const fine = r < 0.022;
  b.mat(fine ? 'gravel' : 'food', tints[0]).uvScale(fine ? 4 : 1).ao(fine ? 0.9 : 0.6).box(w - r, Math.max(0.01, rise * (fine ? 0.8 : 0.55)), d - r, { x, y, z, taper: fine ? 0.45 : 0.55, skip: 'b' }).ao(1).uvScale(1);
  const across = fine ? 8 : Math.max(1, Math.floor(w / (r * 2.05))), deep = fine ? 5 : Math.max(1, Math.floor(d / (r * 1.95)));
  for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) {
    const u = across > 1 ? (i / (across - 1)) * 2 - 1 : 0, v = deep > 1 ? (j / (deep - 1)) * 2 - 1 : 0, k = Math.max(0, 1 - Math.max(u * u, v * v));
    const at = { x: x + u * (w / 2 - r) + (roll() - 0.5) * r * 0.4, y: y + k * rise * 0.75 - r * 0.3, z: z + v * (d / 2 - r) + (roll() - 0.5) * r * 0.4 }, size = r * (0.92 + roll() * 0.16);
    b.mat('food', tints[Math.floor(roll() * tints.length)]);
    if (r > 0.036) b.sphere(size, { ...at, segments: 7, squash }); else b.dome(size, { ...at, y: at.y + r * 0.6, rise: size * squash, segments: 5 });
  }
}

/** Cone of ground spice or a pyramid of tea leaves. */
export function spiceCone(b: B, r: number, h: number, tint: string, x = 0, y = 0, z = 0): void {
  b.mat('sand', tint).cone(r, h, { x, y, z, segments: b.detail ? 14 : 6, caps: false });
}

/** Loaf of the kind every bakery sells, `len` long. */
export function loaf(b: B, len: number, x: number, y: number, z: number, ry = 0, tint = '#c4813d'): void {
  b.at({ x, y, z, ry, s: [len, len * 0.33, len * 0.36] }, (c) => c.mat('food', tint).sphere(0.5, { segments: 10 }));
  if (b.detail) b.at({ x, y: y + len * 0.318, z, ry }, (c) => c.mat('food', '#e8c288').box(len * 0.5, 0.004, len * 0.035, { skip: 'b' }));
}

/** Ring of bread with sesame. */
export function simit(b: B, x: number, y: number, z: number, tint = '#a8642c'): void {
  b.mat('food', tint).torus(0.062, 0.016, { x, y, z, segments: 10 });
}

/** Small curved tea glass on its saucer, filled. */
export function teaGlass(b: B, x: number, y: number, z: number): void {
  if (!b.detail) return;
  b.mat('white', '#f4f1ea').cylinder(0.035, 0.006, { x, y, z, top: 0.05, segments: 10 });
  b.mat('food', '#8a2a10');
  turned(b, [[0.017, 0], [0.024, 0.012], [0.018, 0.04], [0.025, 0.068], [0, 0.068]], x, y + 0.007, z, 9);
  b.mat('glass', '#e8eeee');
  turned(b, [[0.019, 0], [0.026, 0.012], [0.02, 0.04], [0.028, 0.08]], x, y + 0.006, z, 9);
}
