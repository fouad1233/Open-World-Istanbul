import type { ModelBuilderApi } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { FOOD } from './food.ts';
import { GOODS, fishTray, heap, sack, shade, type Goods } from './produce.ts';
import { DRY, GLAZE, SATIN, TAU, ball, bulb, flakes, lump, onDisc, pick, priceTag, sheet } from './shapes.ts';

export interface StallOptions {
  /** Width of the table and its depth, metres. */
  w?: number; d?: number;
  /** Cloth over the stall; `none` = open sky. */
  cloth?: string;
  /** Cloth round the table. */
  skirt?: string;
  /** Rise of the table towards the seller, radians: goods look at the customer. */
  slope?: number;
  text?: string;
}

/** Table of the weekly market under a sagging cloth on poles; `goods` draws on the table: x along it, z = 0 its front edge, y = 0 its top. */
export function stall(b: ModelBuilderApi, o: StallOptions, goods?: (w: number, d: number) => void): void {
  const { w = 2.4, d = 1.1, cloth = '#e9e4d4', skirt = '#2f5f9a', slope = 0.22, text } = o, h = 0.72;
  b.collideBox(w, h + 0.1, d);
  if (cloth !== 'none') marketCloth(b, w + 0.5, d + 1.1, cloth);
  if (b.lod === 2) { b.mat(SATIN, skirt).box(w, h + 0.1, d, { skip: 'b' }); return; }
  b.mat('fabric', skirt);
  b.box(w, h - 0.03, d, { y: 0.03, skip: 'bt' });
  if (b.detail) { b.mat('fabric', shade(skirt, 0.8)); for (let i = 0; i < Math.round(w / 0.16); i++) b.box(0.03, h - 0.05, 0.015, { x: (i + 0.5) * 0.16 - w / 2, y: 0.03, z: -d / 2 - 0.004, skip: 'bk', taper: [0.4, 1] }); }
  b.at({ y: h, z: -d / 2, rx: -slope }, () => {
    b.mat('wood-weathered').box(w + 0.04, 0.03, d / Math.cos(slope), { y: -0.03, z: d / 2 });
    goods?.(w, d);
  });
  // Closed sides under the slope.
  b.mat('wood-weathered'); for (const x of [-1, 1]) b.at({ x: (x * w) / 2 }, () => { const y = h - 0.02, t = y + d * Math.tan(slope); for (const s of [0, 1]) { const p = [[0, y, -d / 2], [0, y, d / 2], [0, t, d / 2]] as const, q = s ? [p[0], p[2], p[1]] as const : p; b.tri(...(q as unknown as [[number, number, number], [number, number, number], [number, number, number]])); } });
  if (text) b.sign(text, Math.min(w * 0.8, 1.6), 0.24, { y: 2.02, z: -d / 2 - 0.35, background: '#fffbe8', color: '#b3161c', font: 'display' });
  // Before the goods, so that their fronts are lit too.
  bulb(b, 0, 1.94, -d / 2 - 0.12, { drop: 0.26, intensity: 22, range: 7 });
}

/** Cloth of the market on four poles, 2.3 m high in front: sags between them, ropes to the ground. */
export function marketCloth(b: ModelBuilderApi, w: number, d: number, color = '#e9e4d4'): void {
  const n = b.detail ? 8 : 2, front = 2.25, back = 2.65;
  b.mat('canvas-awning', color);
  sheet(b, n, n, (u, v) => [(u - 0.5) * w, front + (back - front) * (1 - v) - 0.16 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) - (v > 0.99 ? 0.02 * Math.abs(Math.sin(u * 9)) : 0), (0.5 - v) * d]);
  if (b.lod === 2) return;
  b.mat('steel', '#8b8f92');
  for (const x of [-1, 1]) { b.cylinder(0.02, front, { x: x * (w / 2 - 0.05), z: -d / 2 + 0.05, segments: 6 }); b.cylinder(0.02, back, { x: x * (w / 2 - 0.05), z: d / 2 - 0.05, segments: 6 }); }
  if (b.detail) { b.mat('fabric', '#d8cfae'); for (const x of [-1, 1]) b.tube([[x * (w / 2 - 0.05), front, -d / 2 + 0.05], [x * (w / 2 + 0.1), 0, -d / 2 - 0.25]], 0.004, { segments: 3 }); }
}

/** Table with rows of heaps, parted by boards. `goods` runs from left to right for the customer, front row first. */
export function produceStall(b: ModelBuilderApi, goods: readonly Goods[], o: StallOptions & { rows?: number } = {}): void {
  const { rows = 2 } = o;
  stall(b, o, (w, d) => {
    const cols = Math.ceil(goods.length / rows), cw = w / cols, cd = d / rows;
    goods.forEach((g, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      b.at({ x: ((cols - 1) / 2 - c) * cw, z: (r + 0.5) * cd }, () => {
        heap(b, g, cw - 0.03, cd - 0.03, 0.13, { fine: false });
        priceTag(b, `${GOODS[g].tag} TL`, 0.04 * ((i % 3) - 1), 0.1, cd * 0.22, { w: 0.2 });
      });
    });
    if (!b.detail) return;
    b.mat('wood-light'); for (let c = 0; c <= cols; c++) b.box(0.014, 0.09, d, { x: (c - cols / 2) * cw, z: d / 2, skip: 'b' });
    for (let r = 0; r <= rows; r++) b.box(w, 0.07, 0.014, { z: r * cd, skip: 'b' });
  });
}

/** Olives in white tubs, front rows black, back rows green, with ladles and a tin of oil. */
export function oliveStall(b: ModelBuilderApi, o: StallOptions = {}): void {
  stall(b, { skirt: '#2f6b3a', cloth: '#dfe6da', ...o }, (w, d) => {
    const cols = Math.floor(w / 0.4);
    for (let i = 0; i < cols * 2; i++) b.at({ x: (i % cols - (cols - 1) / 2) * (w / cols), z: 0.24 + Math.floor(i / cols) * 0.42 }, () => {
      b.mat(SATIN, '#eef0ee').cylinder(0.165, 0.12, { top: 0.18, caps: false, segments: 14 });
      const kind = pick<Goods>(['olives', 'green-olives', 'olives', 'olives', 'green-olives'], i), c = GOODS[kind];
      b.mat(GLAZE, c.ground).cone(0.17, 0.06, { y: 0.1, segments: 12 });
      if (!b.detail) return;
      for (let k = 0; k < 42; k++) { const q = 0.155 * Math.sqrt((k + 0.5) / 42), f = k * 2.4; b.mat(GLAZE, shade(c.color, 0.8 + (k % 5) * 0.13)); ball(b, 0.018, { x: q * Math.cos(f), y: 0.1 + 0.06 * (1 - q / 0.17) + 0.005, z: q * Math.sin(f), squash: 0.85, seg: 5, rings: 2, open: 0.45 }); }
      if (i % 3 === 0) { b.mat('wood-light').box(0.018, 0.008, 0.2, { x: 0.05, y: 0.16, z: 0.08, ry: 0.4 }); b.sphere(0.03, { x: 0.02, y: 0.13, z: 0.0, squash: 0.5, segments: 8 }); }
      priceTag(b, `${c.tag} TL`, 0, 0.12, 0.14);
    });
    for (let i = 0; i < 3; i++) b.at({ x: w * 0.3 - i * 0.22, z: d - 0.1 }, () => b.mat('metal-painted', '#c9a21c').box(0.18, 0.28, 0.12).mat('metal-painted', '#2f6b34').box(0.182, 0.1, 0.122, { y: 0.09, skip: 'tb' }));
  });
}

/** Cheese: white blocks in tins, yellow wheels, braids and a goatskin. */
export function cheeseStall(b: ModelBuilderApi, o: StallOptions = {}): void {
  stall(b, { skirt: '#b33a2c', cloth: '#f0ead8', slope: 0.12, ...o }, (w, d) => {
    const cell = w / 5;
    for (let i = 0; i < 5; i++) b.at({ x: (2 - i) * cell, z: 0.24 }, () => {
      if (i % 2 === 0) {
        b.mat('steel').box(cell - 0.08, 0.1, 0.34, { skip: 'bt' }); b.mat(GLAZE, '#f4f1e2').box(cell - 0.1, 0.07, 0.32, { skip: 'b' });
        b.mat(DRY, FOOD.cheese); for (let k = 0; k < (b.detail ? 6 : 1); k++) b.box(b.detail ? 0.11 : cell - 0.14, 0.09, b.detail ? 0.13 : 0.28, { x: ((k % 3) - 1) * 0.125 * (b.detail ? 1 : 0), y: 0.04 + (k === 4 ? 0.05 : 0), z: b.detail ? (Math.floor(k / 3) - 0.5) * 0.15 : 0, bevel: 0.006 });
      } else {
        b.mat('wood-light').box(cell - 0.08, 0.02, 0.36);
        for (let k = 0; k < 3; k++) { b.mat(SATIN, k % 2 ? '#e3b04a' : '#d99a2c').cylinder(0.13 - k * 0.008, 0.075, { y: 0.02 + k * 0.077, segments: 18 }); }
        b.mat(DRY, '#f8df94').box(0.11, 0.07, 0.09, { x: 0.02, y: 0.255, z: -0.02, ry: 0.5 });
      }
      priceTag(b, `${pick([220, 380, 260, 420, 240], i)} TL`, 0, 0.1, 0.16);
    });
    for (let i = 0; i < 4; i++) b.at({ x: (1.5 - i) * w * 0.24, z: 0.68 }, () => {
      if (i === 1) { b.mat(DRY, '#e6d8b8'); lump(b, 0.44, 0.24, 0.3, { rough: 0.07, seg: 14, rings: 6 }); b.mat(DRY, '#fbf5e2').cylinder(0.075, 0.02, { y: 0.225, segments: 10 }); if (b.detail) { b.mat(DRY, '#7a6a4c'); flakes(b, 70, 0.02, () => { const f = b.random(0, TAU); return [0.2 * Math.cos(f), b.random(0.04, 0.16), 0.138 * Math.sin(f), Math.cos(f), 0.3, Math.sin(f)]; }, { slim: 0.2 }); } } else if (i === 2) { b.mat(DRY, '#fbf4dc'); for (let k = 0; k < 5; k++) b.at({ x: (k - 2) * 0.075 }, () => lump(b, 0.065, 0.06, 0.3, { rough: 0.16, seg: 8, rings: 4, waves: 2 })); } else { b.mat('fabric', '#f2efe4'); for (let k = 0; k < 4; k++) b.at({ x: (k % 2 - 0.5) * 0.2, z: (k > 1 ? 0.1 : -0.1) }, () => { b.mat(SATIN, k % 2 ? '#fffdf4' : '#d8e6ee').cylinder(0.075, 0.17, { segments: 12 }).mat(SATIN, '#1f5fa8').cylinder(0.078, 0.02, { y: 0.17, segments: 12 }); }); }
    });
  });
}

/** Spices and teas as steep cones in copper bowls, sacks in front. */
export function spiceStall(b: ModelBuilderApi, o: StallOptions = {}): void {
  const { w = 2.4, d = 1 } = o;
  stall(b, { skirt: '#7a1f2c', cloth: '#c9a24a', ...o, w, d }, (tw) => {
    const kinds: Goods[] = ['red-pepper-flakes', 'turmeric', 'sumac', 'mint', 'cumin', 'black-pepper', 'tea', 'lentils', 'turmeric', 'red-pepper-flakes', 'bulgur', 'mint'];
    kinds.forEach((g, i) => b.at({ x: (2.5 - (i % 6)) * (tw / 6), z: 0.24 + Math.floor(i / 6) * 0.42 }, () => {
      b.mat('brass', '#c47a44').lathe([[0.08, 0], [0.15, 0.03], [0.175, 0.08], [0.168, 0.08], [0.14, 0.05]], { segments: 16, caps: false });
      b.mat(DRY, GOODS[g].color).cone(0.166, 0.17, { y: 0.07, segments: 18 });
      if (!b.detail) return;
      for (const k of [0.7, 1.35]) { b.mat(DRY, shade(GOODS[g].color, k)); flakes(b, 26, 0.012, () => { const q = 0.15 * Math.sqrt(b.random()), f = b.random(0, TAU); return [q * Math.cos(f), 0.071 + 0.17 * (1 - q / 0.166), q * Math.sin(f), Math.cos(f), 1, Math.sin(f)]; }, { slim: 0.8, tilt: 0.2 }); }
      priceTag(b, `${GOODS[g].tag} TL`, 0.05, 0.14, 0.1, { w: 0.14 });
    }));
  });
  if (b.lod < 2) for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * (w / 4), z: -d / 2 - 0.24 }, () => sack(b, pick<Goods>(['bulgur', 'hazelnuts', 'white-beans', 'dates'], i), { r: 0.19, h: 0.36, fine: false }));
}

/** Nuts and dried fruit in open sacks and bins. */
export function nutStall(b: ModelBuilderApi, o: StallOptions = {}): void {
  produceStall(b, ['hazelnuts', 'apricots', 'dates', 'white-beans', 'chestnuts', 'lentils', 'hazelnuts', 'apricots'], { skirt: '#8a5a2c', cloth: '#efe6cf', ...o });
}

/** Fishmonger: tiers of red round trays with fish in fans, ice, bright bulbs. */
export function fishStall(b: ModelBuilderApi, o: { w?: number; text?: string } = {}): void {
  const { w = 2.7, text = 'BALIKÇI' } = o, d = 1.3;
  b.collideBox(w, 0.9, d);
  marketCloth(b, w + 0.5, d + 1.0, '#c7302a');
  if (b.lod === 2) { b.mat(SATIN, '#1f5f9a').box(w, 0.9, d, { skip: 'b' }); return; }
  b.mat(SATIN, '#1f5f9a').box(w, 0.6, d, { skip: 'b' });
  b.at({ y: 0.6, z: -d / 2, rx: -0.42 }, () => {
    b.mat(SATIN, '#1b568c').box(w, 0.05, d * 1.06, { z: d * 0.53, y: -0.05 });
    const n = Math.floor(w / 0.88);
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * 0.88 + (r ? 0 : 0), z: 0.36 + r * 0.7 }, () => {
      const species = pick(['bream', 'bonito', 'mullet', 'anchovy', 'bream', 'bonito'] as const, i + r * 2);
      fishTray(b, { r: r ? 0.33 : 0.4, species });
      priceTag(b, `${{ bream: 450, bonito: 280, mullet: 700, anchovy: 180 }[species]} TL`, 0, 0.05, 0.1, { w: 0.22 });
    });
  });
  b.mat(SATIN, '#1f5f9a').box(w, 0.55, 0.06, { y: 0.6, z: d / 2 - 0.03, skip: 'b' });
  b.sign(text, 1.5, 0.28, { y: 2.0, z: -d / 2 - 0.3, background: '#c7302a', color: '#ffffff', font: 'display', glow: 0.3 });
  for (let i = 0; i < 3; i++) bulb(b, (i - 1) * w * 0.32, 1.86, -0.35, { drop: 0.4, light: i === 1, intensity: 34, range: 8 });
}

/** Zinc bucket full of flowers of one kind; about 0.75 m high. */
export function flowerBucket(b: ModelBuilderApi, o: { color?: string; kind?: 'rose' | 'tulip' | 'daisy' | 'carnation'; h?: number; fine?: boolean } = {}): void {
  const { color = '#d81f3c', kind = 'rose', h = 0.36, fine = true } = o, n = b.detail ? (fine ? 14 : 8) : 0;
  b.mat('steel', '#aab0b4').lathe([[0, 0], [0.12, 0], [0.165, 0.29], [0.172, 0.3], [0.155, 0.29]], { segments: 14, caps: false });
  if (b.detail) b.lathe([[0.146, 0.16], [0.151, 0.17], [0.15, 0.18]], { segments: 14, caps: false });
  b.mat('hedge', '#3a6a2c').at({ y: 0.28 }, () => lump(b, 0.37, h * 0.86, 0.37, { rough: 0.1, seg: 9, rings: 4 }));
  if (!n) { b.mat(SATIN, color).at({ y: 0.42 }, () => lump(b, 0.42, h * 0.6, 0.42, { seg: 9, rings: 3 })); return; }
  b.mat(DRY, '#4a8a34'); flakes(b, 34, 0.09, () => { const f = b.random(0, TAU), q = b.random(0.13, 0.2); return [q * Math.cos(f), 0.3 + b.random(0.02, h * 0.5), q * Math.sin(f), Math.cos(f), 0.5, Math.sin(f)]; }, { slim: 0.4, tilt: 0.5 });
  for (let i = 0; i < n; i++) {
    const f = i * 2.4, q = 0.2 * Math.sqrt((i + 0.5) / n), x = q * Math.cos(f), z = q * Math.sin(f), y = 0.27 + h * (0.93 - (q / 0.2) ** 2 * 0.42) + b.random(-0.02, 0.02);
    b.at({ x, y, z, rz: -x * 2.4, rx: z * 2.4, s: fine ? 1.6 : 2 }, () => blossom(b, kind, color, i));
  }
}

/** Head of a flower, foot at y = 0, 5 to 7 cm. */
export function blossom(b: ModelBuilderApi, kind: 'rose' | 'tulip' | 'daisy' | 'carnation', color: string, i = 0): void {
  const tone = shade(color, 0.86 + (i % 3) * 0.12);
  b.mat(SATIN, tone);
  if (kind === 'tulip') { b.lathe([[0, 0], [0.018, 0.006], [0.024, 0.026], [0.017, 0.055], [0.013, 0.052]], { segments: 6, caps: false }); b.mat(SATIN, shade(color, 0.6)).cylinder(0.014, 0.001, { y: 0.045, segments: 6 }); return; }
  if (kind === 'daisy') { flakes(b, 9, 0.034, (k) => { const f = (k / 9) * TAU; return [0.022 * Math.cos(f), 0.012, 0.022 * Math.sin(f)]; }, { slim: 0.8, tilt: 0.1 }); b.mat(DRY, '#f4b81c').dome(0.012, { y: 0.009, rise: 0.009, segments: 5 }); return; }
  ball(b, 0.027, { y: 0.02, squash: 0.82, seg: 7, rings: 3, open: 0.3 });
  for (const [k, c] of [[0.02, 0.72], [0.011, 1.22]] as const) { b.mat(SATIN, shade(tone, c)); flakes(b, kind === 'carnation' ? 11 : 7, kind === 'carnation' ? 0.024 : 0.028, () => { const f = b.random(0, TAU); return [k * Math.cos(f), 0.034 + (0.02 - k) * 0.7, k * Math.sin(f), Math.cos(f) * 0.9, 0.9, Math.sin(f) * 0.9]; }, { slim: 0.8, tilt: 0.3 }); }
}

const BLOOMS = [['#d8142c', 'rose'], ['#f7f2ea', 'daisy'], ['#f2b21c', 'tulip'], ['#e76fa6', 'carnation'], ['#8a3fa8', 'carnation'], ['#e8541c', 'tulip'], ['#f4c6d4', 'rose'], ['#c41f5a', 'tulip']] as const;

/** Florist on the pavement: stepped bench with buckets under a parasol-like cloth. */
export function flowerStall(b: ModelBuilderApi, o: { w?: number; cloth?: boolean } = {}): void {
  const { w = 2.2, cloth = true } = o, n = Math.floor(w / 0.42);
  b.collideBox(w, 0.7, 1);
  if (cloth) marketCloth(b, w + 0.5, 2.1, '#2f7a4a');
  if (b.lod === 2) { b.mat(SATIN, '#c0506a').box(w, 0.9, 1, { skip: 'b' }); return; }
  for (let r = 0; r < 3; r++) {
    const y = r * 0.26, z = -0.42 + r * 0.4;
    if (r) b.mat('wood-painted', '#3a7a4c').box(w, y, 0.4, { z, skip: 'b' });
    for (let i = 0; i < n - (r % 2); i++) { const [color, kind] = pick(BLOOMS, i * 3 + r * 2); b.at({ x: (i - (n - 1 - (r % 2)) / 2) * 0.42, y, z }, () => flowerBucket(b, { color, kind, fine: false })); }
  }
  if (cloth) bulb(b, 0, 1.98, -0.1, { drop: 0.35 });
}

/** Bread, simit and pastry on a table with a white cloth. */
export function bakeryStall(b: ModelBuilderApi, o: StallOptions = {}): void {
  stall(b, { skirt: '#f0ece0', cloth: '#d9a24a', slope: 0.2, text: 'KÖY EKMEĞİ', ...o }, (w, d) => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) b.at({ x: (i - 3) * w * 0.135, y: 0, z: 0.18 + r * d * 0.32, ry: b.random(-0.15, 0.15) + (r === 1 ? 1.4 : 0) }, () => {
      const c = pick(['#a85c1c', '#c07a30', '#8f4a18'], i + r);
      b.mat(SATIN, c); if (r === 1) lump(b, 0.3, 0.09, 0.13, { rough: 0.03, seg: 10, rings: 4 }); else lump(b, 0.29, 0.12, 0.29, { rough: 0.02, seg: 12, rings: 4 });
      if (b.detail) { b.mat(DRY, '#f3e2bd'); flakes(b, 14, 0.05, onDisc(b, 0.055, r === 1 ? 0.089 : 0.121), { slim: 0.2, tilt: 0.05 }); }
    });
  });
}

const PLACE = { breaksAt: 6, mass: 180, tags: ['market', 'stall', 'light'] } as const;
const people = (d: number): PropDef['spots'] => [-0.6, 0.6].map((x) => ({ position: [x, 0, -d / 2 - 0.5], yaw: Math.PI, pose: 'idle' as const, kind: 'counter' }));

/** Stalls of street markets and shops, by id. */
export const STALLS: PropSet = {
  'stall-vegetables': { about: 'weekly market table with eight vegetables under a cloth, 2.4 m', build: (b, { seed }) => produceStall(b, ['tomatoes', 'peppers', 'aubergines', 'cucumbers', 'potatoes', 'onions', 'red-peppers', 'carrots'], { cloth: pick(['#e9e4d4', '#3f78b8', '#d8762c'], seed) }), spots: people(1.1), ...PLACE },
  'stall-fruit': { about: 'weekly market table with eight kinds of fruit, 2.4 m', build: (b, { seed }) => produceStall(b, ['oranges', 'apples', 'lemons', 'pomegranates', 'peaches', 'green-apples', 'grapes', 'bananas'], { skirt: '#a8321f', cloth: pick(['#d8762c', '#e9e4d4', '#3f78b8'], seed) }), spots: people(1.1), ...PLACE },
  'stall-greens': { about: 'lettuce, parsley and spinach in bunches, 2.4 m', build: (b) => produceStall(b, ['lettuce', 'parsley', 'spinach', 'lettuce', 'cucumbers', 'parsley'], { skirt: '#3a6a34', cloth: '#e9e4d4' }), spots: people(1.1), ...PLACE },
  'stall-berries': { about: 'strawberries and cherries in heaps, 1.6 m', build: (b) => produceStall(b, ['strawberries', 'cherries', 'apricots', 'strawberries'], { w: 1.6, d: 1, skirt: '#d8dcd8', cloth: '#c7302a' }), spots: people(1), ...PLACE },
  'stall-nuts': { about: 'nuts and dried fruit, 2.4 m', build: (b) => nutStall(b), spots: people(1.1), ...PLACE },
  'stall-olives': { about: 'twelve tubs of olives and tins of oil, 2.4 m', build: (b) => oliveStall(b), spots: people(1.1), ...PLACE },
  'stall-cheese': { about: 'white cheese, wheels, braids and tulum in goatskin, 2.4 m', build: (b) => cheeseStall(b), spots: people(1.1), ...PLACE },
  'stall-spices': { about: 'cones of spice in copper bowls with sacks in front, 2.4 m', build: (b) => spiceStall(b), spots: people(1.5), ...PLACE },
  'stall-fish': { about: 'fishmonger with six red trays of fish on ice, 2.7 m', build: (b) => fishStall(b), spots: people(1.3), ...PLACE, mass: 300 },
  'stall-flowers': { about: 'florist with buckets on three steps, 2.2 m', build: (b) => flowerStall(b), spots: people(1), ...PLACE },
  'stall-bread': { about: 'country bread on a table, 2.4 m', build: (b) => bakeryStall(b), spots: people(1.1), ...PLACE },
  'stall-empty': { about: 'empty market table with its cloth, 2.4 m', build: (b, { seed }) => stall(b, { cloth: pick(['#e9e4d4', '#3f78b8', '#d8762c'], seed) }), ...PLACE, mass: 60 },
  'flower-bucket': { about: 'zinc bucket of cut flowers, eight kinds, 0.7 m', build: (b, { seed }) => { const [color, kind] = pick(BLOOMS, seed); if (b.lod === 2) b.mat(SATIN, color).box(0.4, 0.7, 0.4, { skip: 'b' }); else flowerBucket(b, { color, kind }); b.collideCylinder(0.16, 0.6); }, mass: 6, breaksAt: 2, tags: ['market', 'plant'] },
};
