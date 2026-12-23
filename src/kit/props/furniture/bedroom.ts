/** Bedroom, children's room and hall. */
import type { PropSet } from '../types.ts';
import { goodsRow, packet, teddy } from './goods.ts';
import { type B, board, fronts, handle, legs, moving, panel, pick, plain, rod, seat, shell, type Spot, stand, turned } from './parts.ts';

const WALNUT = '#6b4429';

export interface BedOptions {
  /** Width of the mattress. */
  w?: number;
  /** Blanket. */
  color?: string;
  frame?: string;
}

/** Bed with headboard at +Z, turned-back sheet, pillows and a folded blanket at the foot. */
export function bed(b: B, o: BedOptions = {}): void {
  const { w = 1.6, color = '#4f6f8c', frame = WALNUT } = o, d = 2.08, z1 = d / 2, two = w > 1.2;
  b.collideBox(w + 0.06, 0.52, d).collideBox(w + 0.1, 0.6, 0.08, { y: 0.52, z: z1 - 0.04 });
  if (plain(b, ['fabric', color, w, 0.52, d], ['wood-dark', frame, w + 0.1, 1.1, 0.06, 0, 0, z1 - 0.03], ['white', '#f4f1ea', w, 0.1, 0.5, 0, 0.5, z1 - 0.35])) return;
  b.mat('wood-dark', frame);
  for (const x of [-1, 1]) b.box(0.07, 0.36, 0.07, { x: x * (w / 2 + 0.01), z: -z1 + 0.05 }).box(0.03, 0.2, d - 0.1, { x: x * (w / 2 + 0.015), y: 0.16 }).box(0.07, 1.06, 0.07, { x: x * (w / 2 + 0.01), z: z1 - 0.035 }).sphere(0.042, { x: x * (w / 2 + 0.01), y: 1.04, z: z1 - 0.035, segments: 9 });
  b.box(w, 0.2, 0.03, { y: 0.16, z: -z1 + 0.05 }).box(w, 0.62, 0.035, { y: 0.4, z: z1 - 0.035, bevel: 0.01 });
  for (let i = 0, n = two ? 4 : 2; i < n; i++) b.box(w / n - 0.07, 0.44, 0.012, { x: -w / 2 + (i + 0.5) * (w / n), y: 0.5, z: z1 - 0.057, bevel: 0.005 });
  b.mat('white', '#f2efe6').box(w - 0.02, 0.2, d - 0.14, { y: 0.28, z: -0.005, round: 0.05 });
  // Quilt that falls over the sides, sheet turned back over it.
  b.mat('fabric', color).box(w + 0.07, 0.2, d - 0.72, { y: 0.315, z: -0.3, round: 0.06 }).mat('white', '#faf8f2').box(w + 0.075, 0.06, 0.26, { y: 0.465, z: 0.35, round: 0.028 });
  b.mat('kilim').box(w + 0.09, 0.07, 0.46, { y: 0.463, z: -0.74, round: 0.03 });
  const n = two ? 2 : 1;
  for (let i = 0; i < n; i++) b.at({ x: ((i * 2 - n + 1) * w) / 4, y: 0.46, z: z1 - 0.32, rx: 0.32 }, (c) => c.mat('white', '#fbfaf6').box(Math.min(0.68, w - 0.2), 0.15, 0.44, { round: 0.07 }));
  if (two) b.at({ y: 0.55, z: z1 - 0.52, rx: 0.9 }, (c) => c.mat('fabric', pick(['#c9803a', '#8f3b46'], w * 10)).box(0.4, 0.12, 0.34, { round: 0.055 }));
}

/** Two beds above each other with ladder and rail. */
export function bunkBed(b: B, o: { frame?: string } = {}): void {
  const { frame = '#c49a68' } = o, w = 0.96, d = 2.04, h = 1.72;
  b.collideBox(w, 0.45, d).collideBox(w, 0.5, d, { y: 1.15 });
  if (plain(b, ['fabric', '#3f7f9f', w, 0.45, d], ['fabric', '#d8742a', w, 0.3, d, 0, 1.2], ['wood-light', frame, w, h, 0.05, 0, 0, d / 2 - 0.03])) return;
  b.mat('wood-light', frame);
  legs(b, w, d, h, 0.06);
  for (const y of [0.24, 1.18]) {
    for (const s of [-1, 1]) b.box(0.03, 0.14, d - 0.1, { x: s * (w / 2 - 0.03), y }).box(w - 0.1, 0.14, 0.03, { y, z: s * (d / 2 - 0.03) });
    b.box(w - 0.08, 0.02, d - 0.08, { y: y + 0.03 });
  }
  for (const s of [-1, 1]) for (const y of [0.62, 0.78, 1.5, 1.64]) b.box(w - 0.1, 0.06, 0.022, { y, z: s * (d / 2 - 0.03) });
  for (const y of [1.46, 1.62]) b.box(0.022, 0.06, d - 0.1, { x: w / 2 - 0.03, y }).box(0.022, 0.06, d * 0.55, { x: -w / 2 + 0.03, y, z: d * 0.2 });
  for (const s of [-1, 1]) b.box(0.03, h - 0.05, 0.05, { x: -w / 2 - 0.03, z: -d / 2 + 0.28 + s * 0.17 });
  for (let i = 0; i < 5; i++) b.box(0.028, 0.028, 0.32, { x: -w / 2 - 0.03, y: 0.24 + i * 0.27, z: -d / 2 + 0.28 });
  ([[0.29, '#3f7f9f'], [1.23, '#d8742a']] as const).forEach(([y, tint]) => {
    b.mat('white').box(w - 0.1, 0.14, d - 0.12, { y, round: 0.04 }).mat('fabric', tint).box(w - 0.09, 0.09, d - 0.7, { y: y + 0.075, z: -0.24, round: 0.035 }).mat('white', '#fbfaf6').box(0.6, 0.12, 0.36, { y: y + 0.13, z: d / 2 - 0.28, round: 0.055 });
  });
  teddy(b, 0.3, 0.22, 0.47, 0.42, '#b98550');
}

/** Baby cot with bars, mattress and a mobile of felt animals. */
export function babyCot(b: B, o: { color?: string } = {}): void {
  const { color = '#f0ece0' } = o, w = 0.68, d = 1.24, h = 0.94;
  b.collideBox(w, h, d);
  if (plain(b, ['white', color, w, h, d])) return;
  b.mat('white', color);
  legs(b, w, d, h, 0.045);
  for (const s of [-1, 1]) {
    for (const y of [0.32, h - 0.05]) b.box(0.03, 0.04, d - 0.06, { x: s * (w / 2 - 0.022), y }).box(w - 0.06, 0.04, 0.03, { y, z: s * (d / 2 - 0.022) });
    for (let i = 0; i < 13; i++) b.box(0.012, h - 0.4, 0.012, { x: s * (w / 2 - 0.022), y: 0.35, z: -d / 2 + 0.09 + (i * (d - 0.18)) / 12 });
    for (let i = 0; i < 7; i++) b.box(0.012, h - 0.4, 0.012, { x: -w / 2 + 0.08 + (i * (w - 0.16)) / 6, y: 0.35, z: s * (d / 2 - 0.022) });
  }
  b.box(w - 0.06, 0.02, d - 0.06, { y: 0.34 }).mat('fabric', '#dfe9ee').box(w - 0.08, 0.1, d - 0.08, { y: 0.36, round: 0.03 }).mat('fabric', '#e8b7a0').box(w - 0.09, 0.04, 0.6, { y: 0.435, z: -0.24, round: 0.018 });
  b.mat('white');
  rod(b, [[0, h - 0.03, d / 2 - 0.02], [0, 1.45, d / 2 - 0.02], [0, 1.52, d / 2 - 0.1], [0, 1.52, 0.24]], 0.009);
  b.at(0, 1.5, 0.24, (c) => c.ring(5, 0.13, (k, i) => { k.mat('white').cylinder(0.0015, 0.2, { y: -0.2, segments: 3 }).box(0.006, 0.006, 0.13, { z: 0.065 }); k.mat('fabric', pick(['#e2b32c', '#d8574a', '#5f9fbf', '#7fae5a', '#b07fc0'], i)).sphere(0.032, { y: -0.25, segments: 7 }).sphere(0.018, { y: -0.21, z: -0.025, segments: 6 }); }));
}

/** Wardrobe with `doors` hinged leaves as nodes `door`, clothes on a rail inside. */
export function wardrobe(b: B, o: { w?: number; color?: string; mirror?: boolean; seed?: number } = {}): void {
  const { w = 1.5, color = WALNUT, mirror = true, seed = 0 } = o, h = 2.1, d = 0.58, n = Math.max(2, Math.round(w / 0.5)), lw = w / n;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', color, w, h, d])) return;
  b.mat('wood-dark', color).box(w - 0.05, 0.08, d - 0.05).at(0, 0.08, 0, (c) => shell(c, w, h - 0.1, d - 0.02, 0.02, { z: 0.01 })).box(w + 0.05, 0.05, d + 0.04, { y: h - 0.05, bevel: 0.015 }).box(w - 0.04, 0.02, d - 0.05, { y: h - 0.4 });
  b.mat('chrome').at({ x: -w / 2 + 0.02, y: h - 0.47, rz: -Math.PI / 2 }, (c) => c.cylinder(0.012, w - 0.04, { segments: 8 }));
  for (let i = 0, k = Math.round(w / 0.1); i < k; i++) garment(b, -w / 2 + 0.09 + (i * (w - 0.18)) / (k - 1), h - 0.47, 0, seed + i, 0.8 + ((i * 7) % 5) * 0.06);
  b.at(0, 0, 0, () => goodsRow(b, 'folded', w - 0.1, 0.28, 0.4, seed, h - 0.38, -0.2));
  goodsRow(b, 'shoes', w - 0.1, 0.2, 0.35, seed + 3, 0.1, -0.2);
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? -1 : 1, hinge = -w / 2 + lw * i + (s > 0 ? 0 : lw);
    moving(b, 'door', [hinge, 0.1, -d / 2], (c) => {
      const x = (s * lw) / 2, dh = h - 0.17;
      c.mat('wood-dark', color).box(lw - 0.005, dh, 0.022, { x, z: 0.011, bevel: 0.003 });
      if (mirror && i === Math.floor(n / 2)) c.mat('chrome', '#cdd6da').box(lw - 0.12, dh - 0.16, 0.003, { x, y: 0.08, z: -0.001 });
      else for (const [y, ph] of [[0.08, dh * 0.36], [dh * 0.36 + 0.16, dh * 0.64 - 0.24]] as const) c.box(lw - 0.14, ph, 0.012, { x, y, z: -0.002, bevel: 0.006 });
      handle(c, 0.16, s * (lw - 0.04), dh * 0.52, 0, true);
    });
  }
}

/** Shirt, coat or dress on a hanger that hangs on a rail along x; `y` is the rail. */
export function garment(b: B, x: number, y: number, z: number, seed: number, len = 0.75): void {
  const tint = pick(['#2f3f57', '#e9e5db', '#7f2d33', '#54664b', '#26282c', '#c4a985', '#8fa7bf', '#b8612f', '#5a4a6f', '#d8c25a'], seed * 3 + 1);
  if (!b.detail) { b.mat('fabric', tint).box(0.05, len, 0.42, { x, y: y - len - 0.05, z }); return; }
  b.mat('chrome').box(0.003, 0.06, 0.003, { x, y: y - 0.05, z });
  b.mat('fabric', tint).at({ x, y: y - 0.06, z }, (c) => {
    // Seen from the side: shoulders slope from the hanger, the hem is a little wider.
    c.loft([{ z: -0.23, outline: [[0.012, -0.1], [0.022, -len], [-0.022, -len], [-0.012, -0.1]] }, { z: -0.05, outline: [[0.028, -0.02], [0.034, -len], [-0.034, -len], [-0.028, -0.02]] }, { z: 0.05, outline: [[0.028, -0.02], [0.034, -len], [-0.034, -len], [-0.028, -0.02]] }, { z: 0.23, outline: [[0.012, -0.1], [0.022, -len], [-0.022, -len], [-0.012, -0.1]] }].map((s) => ({ z: s.z, outline: s.outline.map(([u, v]) => [u!, v!] as const).reverse() })), { smooth: false });
    c.at({ z: -0.235, y: -0.36, rx: -0.12 }, () => c.box(0.036, 0.3, 0.05, { taper: 0.8 }));
  });
}

/** Bedside table with drawer, lamp space and an alarm clock. */
export function bedsideTable(b: B, o: { color?: string } = {}): void {
  const { color = WALNUT } = o, w = 0.45, h = 0.52, d = 0.38;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', color, w, h, d])) return;
  b.mat('wood-dark', color).at(0, 0.1, 0, (c) => shell(c, w, h - 0.1, d, 0.018)).box(w + 0.03, 0.022, d + 0.03, { y: h - 0.01, bevel: 0.007 });
  legs(b, w - 0.03, d - 0.03, 0.1, 0.04);
  fronts(b, w - 0.04, 0.16, 1, { mat: 'wood-dark', tint: color, y: 0.32, z: -d / 2 + 0.002, handle: 'none' });
  b.mat('brass').sphere(0.014, { y: 0.39, z: -d / 2 - 0.012, segments: 8 }).mat('wood-dark', color).box(w - 0.04, 0.016, d - 0.03, { y: 0.305 });
  for (let i = 0; i < 3; i++) b.mat('paper', pick(['#7b2f2a', '#2c4660', '#cf9b3a'], i)).box(0.2 - i * 0.02, 0.026, 0.14, { y: 0.118 + i * 0.026, ry: i * 0.14 - 0.1, skip: 'b' });
  b.mat('metal-painted', '#b8322a').at({ x: 0.13, y: h + 0.052, z: -0.08, rx: -Math.PI / 2 }, (c) => c.cylinder(0.04, 0.035, { segments: 14 }).mat('white').cylinder(0.034, 0.002, { y: 0.035, segments: 14 }).mat('black').box(0.004, 0.002, 0.024, { y: 0.037, z: 0.01 }));
  for (const s of [-1, 1]) b.mat('brass').sphere(0.014, { x: 0.13 + s * 0.026, y: h + 0.085, z: -0.09, segments: 7 }).mat('black').box(0.006, 0.03, 0.006, { x: 0.13 + s * 0.022, y: h + 0.01, z: -0.095 });
}

/** Dressing table with three-part mirror, bottles and a stool in front. */
export function dressingTable(b: B, o: { color?: string } = {}): void {
  const { color = '#e9e2d0' } = o, w = 1.05, h = 0.76, d = 0.42;
  b.collideBox(w, h, d).collideCylinder(0.19, 0.44, { z: -0.42 });
  if (plain(b, ['white', color, w, h, d], ['chrome', undefined, w * 0.7, 0.6, 0.03, 0, h, d / 2 - 0.03])) return;
  b.mat('white', color);
  for (const x of [-1, 1]) for (const z of [-1, 1]) turned(b, [[0.014, 0], [0.022, 0.1], [0.016, 0.3], [0.03, 0.5], [0.028, 0.6]], x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05), 8);
  b.box(w - 0.05, 0.15, d - 0.04, { y: 0.59 }).box(w, 0.024, d, { y: h - 0.024, bevel: 0.008 });
  fronts(b, w - 0.08, 0.13, 3, { tint: color, y: 0.6, z: -d / 2 + 0.002, handle: 'none' });
  for (const x of [-0.32, 0, 0.32]) b.mat('brass').sphere(0.012, { x, y: 0.665, z: -d / 2 - 0.01, segments: 7 });
  for (const [x, ry, mw, mh] of [[0, 0, 0.42, 0.66], [-0.32, -0.35, 0.24, 0.56], [0.32, 0.35, 0.24, 0.56]] as const) b.at({ x, y: h, z: d / 2 - (x ? 0.07 : 0.03), ry }, (c) => { c.mat('white', color).box(mw, mh, 0.024, { bevel: 0.01 }).mat('chrome', '#d3dadd').box(mw - 0.06, mh - 0.06, 0.004, { y: 0.03, z: -0.0125 }); });
  for (let i = 0; i < 6; i++) b.mat('glass', pick(['#e8b7a0', '#a9c9d8', '#e2c25a'], i)).box(0.035, 0.05 + (i % 3) * 0.02, 0.03, { x: -0.4 + i * 0.055, y: h, z: -0.02 + (i % 2) * 0.07, bevel: 0.004 }).mat('gold').cylinder(0.01, 0.018, { x: -0.4 + i * 0.055, y: h + 0.05 + (i % 3) * 0.02, z: -0.02 + (i % 2) * 0.07, segments: 6 });
  b.mat('wood-dark').box(0.05, 0.014, 0.18, { x: 0.3, y: h, z: -0.05, ry: 0.5, bevel: 0.005 });
  b.at(0, 0, -0.42, (c) => { c.mat('white', color); legs(c, 0.28, 0.28, 0.38, 0.03, { round: true }); c.mat('fabric', '#c98a8a').cylinder(0.185, 0.03, { y: 0.375, segments: 16 }).dome(0.185, { y: 0.405, rise: 0.045, segments: 16 }); });
}

/** Dowry chest of a grandmother: painted wood, iron bands, node `lid`. */
export function dowryChest(b: B): void {
  const w = 1, h = 0.5, d = 0.5;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', '#7a3a26', w, h, d])) return;
  b.mat('wood-dark', '#7a3a26').at(0, 0.05, 0, (c) => shell(c, w, h - 0.14, d, 0.025, { top: false })).box(w, h - 0.14, 0.025, { y: 0.05, z: -d / 2 + 0.0125 });
  legs(b, w - 0.04, d - 0.04, 0.05, 0.07);
  b.mat('fabric', '#f2ede0').box(w - 0.08, 0.1, d - 0.08, { y: 0.27, round: 0.03 });
  b.mat('brass');
  for (const x of [-0.36, 0.36]) b.box(0.04, h - 0.14, 0.004, { x, y: 0.05, z: -d / 2 - 0.002 });
  for (const x of [-0.18, 0.18]) for (const [k, tint] of [[0.085, '#d9b04a'], [0.062, '#2f5f5a'], [0.036, '#c8452f']] as const) b.mat('wood-dark', tint).at({ x, y: 0.22, z: -d / 2 + 0.002, rx: -Math.PI / 2 }, (c) => c.cylinder(k, 0.012 - k * 0.09, { segments: 8, flat: true }));
  moving(b, 'lid', [0, h - 0.09, d / 2], (c) => {
    c.mat('wood-dark', '#7a3a26').box(w + 0.02, 0.09, d + 0.02, { z: -d / 2, bevel: 0.02 }).mat('brass');
    for (const x of [-0.36, 0.36]) c.box(0.04, 0.094, d + 0.026, { x, z: -d / 2, bevel: 0.02 });
    c.box(0.07, 0.09, 0.012, { y: -0.03, z: -d - 0.014 });
  });
}

/** Toy box with node `lid`, a bear, blocks and a ball. */
export function toyBox(b: B): void {
  const w = 0.7, h = 0.38, d = 0.4;
  b.collideBox(w, h, d);
  if (plain(b, ['white', '#5f9fbf', w, h, d])) return;
  b.mat('white', '#5f9fbf').at(0, 0, 0, (c) => shell(c, w, h, d, 0.02, { top: false })).box(w, h, 0.02, { z: -d / 2 + 0.01, bevel: 0.004 });
  for (let i = 0; i < 4; i++) b.tint(pick(['#e2b32c', '#d8574a', '#7fae5a', '#f4f1e8'], i)).at({ x: 0.24 - i * 0.16, y: 0.19, z: -d / 2 - 0.004, rz: i * 0.2 - 0.3 }, (c) => c.box(0.11, 0.11, 0.01, { y: -0.055, bevel: 0.003 }));
  b.mat('white', '#8a5a3a').box(w - 0.04, 0.02, d - 0.04, { y: 0.2 });
  teddy(b, 0.32, -0.17, 0.2, 0.03, '#b98550');
  b.mat('plastic', '#d8302a').sphere(0.1, { x: 0.14, y: 0.24, z: 0.02, segments: 12 }).tint('#f4d03a').box(0.14, 0.08, 0.1, { x: 0.02, y: 0.22, z: -0.1, ry: 0.4, bevel: 0.006 });
  moving(b, 'lid', [0, h, d / 2], (c) => c.mat('white', '#e2b32c').box(w + 0.02, 0.02, d + 0.02, { z: -d / 2, bevel: 0.005 }));
}

/** Toys lying on the floor: wooden blocks, a truck, a railway curve. */
export function floorToys(b: B): void {
  if (plain(b, ['plastic', '#d8574a', 0.7, 0.1, 0.5])) return;
  const T = ['#d8574a', '#e2b32c', '#5f9fbf', '#7fae5a'];
  for (let i = 0; i < 9; i++) b.mat('wood-light', T[i % 4]).box(0.05, 0.05, 0.05, { x: 0.22 + (i % 3) * 0.054, y: Math.floor(i / 3) * 0.05, z: 0.1 + Math.sin(i) * 0.008, ry: i * 0.13, bevel: 0.004 });
  b.mat('wood-light', '#b8322a').at({ x: 0.27, y: 0.15, z: 0.1, ry: 0.7 }, (c) => c.roof('gable', 0.1, 0.06, 0.05, { overhang: 0 }));
  b.at({ x: -0.15, z: -0.12, ry: 0.6 }, (c) => {
    c.mat('plastic', '#e2b32c').box(0.12, 0.08, 0.16, { y: 0.045, z: 0.05, bevel: 0.008 }).tint('#d8302a').box(0.11, 0.1, 0.08, { y: 0.03, z: -0.08, bevel: 0.012 }).mat('glass-dark').box(0.09, 0.035, 0.004, { y: 0.08, z: -0.121 });
    for (const x of [-0.06, 0.06]) for (const z of [-0.08, 0.02, 0.1]) c.mat('rubber').at({ x, y: 0.028, z, rz: Math.PI / 2 }, () => c.cylinder(0.028, 0.02, { y: -0.01, segments: 9 }));
  });
  for (const r of [0.22, 0.26]) b.mat('wood-light').torus(r, 0.006, { x: -0.2, y: 0.002, z: 0.12, segments: 18, start: 0, sweep: 2.6 });
  packet(b, 0.13, 0.03, 0.18, 0.08, 0, -0.18, '#3f8f4e', '#f4f1e8');
}

/** Writing desk of a pupil: shelf with books, lamp space, exercise book, chair pushed in. */
export function pupilDesk(b: B, o: { color?: string; seed?: number } = {}): void {
  const { color = '#d9c39a', seed = 0 } = o, w = 1.1, d = 0.55, h = 0.74;
  b.collideBox(w, h, d);
  if (plain(b, ['white', color, w, 0.04, d, 0, h - 0.04], ['white', color, w, h - 0.04, 0.04, 0, 0, d / 2 - 0.04])) return;
  b.mat('wood-light', color);
  board(b, w, 0.025, d, 0, h - 0.025);
  for (const x of [-w / 2 + 0.012, w / 2 - 0.012, w / 2 - 0.36]) board(b, 0.022, h - 0.025, d - 0.04, x);
  b.box(w - 0.4, 0.3, 0.016, { x: -0.18, y: 0.35, z: d / 2 - 0.04 });
  b.at(w / 2 - 0.186, 0, 0, () => fronts(b, 0.33, h - 0.05, 1, { mat: 'white', tint: '#5f9fbf', y: 0.02, z: -d / 2 + 0.021, rows: 3 }));
  b.mat('wood-light', color);
  board(b, w, 0.02, 0.2, 0, h + 0.32, d / 2 - 0.1);
  for (const s of [-1, 1]) board(b, 0.02, 0.32, 0.2, s * (w / 2 - 0.01), h, d / 2 - 0.1);
  goodsRow(b, 'books', w * 0.6, 0.27, 0.17, seed, h, d / 2 - 0.19);
  b.at(0.2, h + 0.34, d / 2 - 0.1, () => teddy(b, 0.22, 0, 0, 0, '#e6d4bc'));
  b.mat('paper').box(0.3, 0.006, 0.21, { x: -0.12, y: h, z: -0.08, ry: 0.12 }).mat('plastic', '#e2b32c').box(0.008, 0.008, 0.15, { x: 0.06, y: h + 0.002, z: -0.08, ry: 0.5 });
  b.mat('plastic', '#d8574a').cylinder(0.035, 0.1, { x: -0.46, y: h, z: -0.05, segments: 10 });
  for (let i = 0; i < 6; i++) b.mat('wood-light', pick(['#d8302a', '#2f6fb0', '#3f8f4e'], i)).box(0.006, 0.16, 0.006, { x: -0.475 + i * 0.006, y: h + 0.01, z: -0.06 + (i % 2) * 0.02 });
}

/** Narrow shoe cabinet with tilting doors, key bowl and a shoehorn on top. */
export function shoeCabinet(b: B, o: { color?: string } = {}): void {
  const { color = '#e9e2d0' } = o, w = 0.8, h = 1, d = 0.26;
  b.collideBox(w, h, d);
  if (plain(b, ['white', color, w, h, d])) return;
  b.mat('white', color).box(w, h - 0.02, d - 0.02, { z: 0.01 }).mat('wood-light').box(w + 0.02, 0.022, d + 0.02, { y: h - 0.02, bevel: 0.005 });
  fronts(b, w - 0.01, h - 0.08, 1, { tint: color, y: 0.05, z: -d / 2, rows: 3 });
  b.mat('iznik');
  turned(b, [[0.03, 0], [0.07, 0.03], [0.085, 0.05], [0.08, 0.05], [0.03, 0.01], [0, 0.01]], -0.2, h, 0, 14);
  b.mat('chrome').torus(0.015, 0.002, { x: -0.2, y: h + 0.02, segments: 8 }).mat('brass').box(0.05, 0.003, 0.012, { x: -0.18, y: h + 0.022, ry: 0.5 });
}

/** Tall hall mirror in a carved frame; stands or hangs, back at z = 0. */
export function hallMirror(b: B, o: { w?: number; h?: number; frame?: string } = {}): void {
  const { w = 0.55, h = 1.5, frame = '#b98a3e' } = o;
  if (plain(b, ['chrome', '#cdd6da', w, h, 0.03, 0, 0, -0.02])) return;
  b.mat('wood-dark', frame);
  for (const s of [-1, 1]) b.box(0.05, h, 0.03, { x: s * (w / 2 - 0.025), z: -0.015, bevel: 0.01 }).box(w, 0.05, 0.03, { y: s > 0 ? h - 0.05 : 0, z: -0.015, bevel: 0.01 }).box(0.012, h - 0.1, 0.012, { x: s * (w / 2 - 0.056), y: 0.05, z: -0.02 });
  b.mat('gold').at({ y: h + 0.01, z: -0.02, rx: -Math.PI / 2 }, (c) => c.cylinder(0.075, 0.016, { segments: 14 }).ring(9, 0.05, () => c.sphere(0.017, { y: 0.012, segments: 6 })));
  for (const s of [-1, 1]) b.at({ x: s * 0.07, y: h - 0.01, z: -0.016, rz: -s * 1.25 }, (c) => c.box(0.05, 0.16, 0.014, { taper: [0.2, 1], bevel: 0.004 }));
  b.mat('chrome', '#d3dadd').box(w - 0.1, h - 0.1, 0.004, { y: 0.05, z: -0.012 });
}

/** Coat stand with a coat, a hat and a bag. */
export function coatStand(b: B, o: { seed?: number } = {}): void {
  const { seed = 0 } = o;
  b.collideCylinder(0.12, 1.75);
  if (plain(b, ['wood-dark', undefined, 0.3, 1.8, 0.3])) return;
  b.mat('wood-dark');
  turned(b, [[0.03, 0.12], [0.022, 0.3], [0.03, 0.9], [0.02, 1.5], [0.03, 1.75], [0, 1.82]], 0, 0, 0, 10);
  b.ring(4, 0, (c) => rod(c, [[0, 0.14, 0], [0, 0.12, -0.14], [0, 0.01, -0.26]], 0.016));
  b.ring(6, 0, (c, i) => rod(c, [[0, 1.5 + (i % 2) * 0.14, 0], [0, 1.54 + (i % 2) * 0.14, -0.13], [0, 1.6 + (i % 2) * 0.14, -0.15]], 0.01));
  b.at({ ry: Math.PI / 2, x: 0 }, (c) => c.at({ x: 0.13, y: 0.02 }, () => garment(c, 0.02, 1.6, 0, seed + 2, 0.95)));
  b.mat('fabric', '#4a4238').at({ x: -0.13, y: 1.7, z: -0.06, rz: 0.4 }, (c) => c.cylinder(0.14, 0.012, { segments: 16 }).cylinder(0.085, 0.09, { y: 0.01, top: 0.075, segments: 14 }));
  b.mat('leather', '#8a5a34').box(0.09, 0.22, 0.26, { x: -0.2, y: 1.0, z: 0.1, round: 0.03 }).tube([[-0.2, 1.2, 0.0], [-0.12, 1.55, 0.07], [-0.2, 1.2, 0.2]], 0.007, { segments: 5 });
}

/** Stand with three umbrellas. */
export function umbrellaStand(b: B): void {
  b.collideCylinder(0.13, 0.5);
  if (plain(b, ['metal-painted', '#3a4a4a', 0.24, 0.8, 0.24])) return;
  b.mat('metal-painted', '#3a4a4a').cylinder(0.11, 0.5, { segments: 14, top: 0.13, caps: false }).cylinder(0.11, 0.012, { segments: 14 }).torus(0.13, 0.008, { y: 0.492, segments: 14 });
  b.at({ y: 0.012 }, (c) => c.at({ rx: Math.PI, y: 0.3 }, () => c.cylinder(0.12, 0.004, { segments: 12 })));
  for (let i = 0; i < 3; i++) b.at({ x: Math.cos(i * 2.1) * 0.03, z: Math.sin(i * 2.1) * 0.03, y: 0.05, rz: -Math.cos(i * 2.1) * 0.07, rx: Math.sin(i * 2.1) * 0.07 }, (c) => { c.mat('fabric', pick(['#26282c', '#8f2a2a', '#2f4f6f'], i)).cylinder(0.012, 0.62, { top: 0.034, segments: 8 }).mat('wood-dark'); rod(c, [[0, 0.6, 0], [0, 0.82, 0], [0.03, 0.86, 0], [0.06, 0.82, 0]], 0.009, 5); });
}

/** Door mat with stripes. */
export function doorMat(b: B): void {
  if (plain(b, ['carpet', '#6a5236', 0.7, 0.012, 0.42])) return;
  b.mat('carpet', '#6a5236').box(0.7, 0.012, 0.42, { bevel: 0.004 }).mat('carpet', '#2f2820');
  for (const z of [-0.15, 0.15]) b.box(0.6, 0.002, 0.035, { y: 0.012, z });
}

const lying = (x: number, y: number): Spot => ({ position: [x, y, 0], yaw: 0, pose: 'sit', kind: 'bed' });

export const BEDROOM: PropSet = {
  'bed-double': { about: 'double bed 1.6 x 2 m, headboard at +Z', build: (b, { seed }) => bed(b, { color: pick(['#4f6f8c', '#8a5a4a', '#5f7a5a'], seed) }), spots: [lying(0.4, 0.52), lying(-0.4, 0.52), seat(0.8, 0.5, -0.3, -Math.PI / 2), seat(-0.8, 0.5, -0.3, Math.PI / 2)], tags: ['bedroom', 'bed'] },
  'bed-single': { about: 'single bed 0.95 x 2 m, headboard at +Z', build: (b, { seed }) => bed(b, { w: 0.95, color: pick(['#c9803a', '#4f7f8c', '#8a4a5a'], seed) }), spots: [lying(0, 0.52), seat(-0.45, 0.5, -0.3, Math.PI / 2)], tags: ['bedroom', 'bed'] },
  'bunk-bed': { about: 'bunk bed with ladder, 1.72 m', build: (b) => bunkBed(b), spots: [lying(0, 0.47), lying(0, 1.41)], tags: ['children', 'bed'] },
  'baby-cot': { about: 'baby cot with bars and a mobile', build: (b) => babyCot(b), tags: ['children', 'bed'] },
  wardrobe: { about: 'wardrobe 1.5 x 2.1 m full of clothes, nodes door, door2, door3, one with mirror', build: (b, { seed }) => wardrobe(b, { seed, color: pick([WALNUT, '#b08a5c', '#8f6a4a'], seed) }), spots: [stand('wardrobe', -0.8, 'pickup')], tags: ['bedroom', 'storage'] },
  'bedside-table': { about: 'bedside table with books and an alarm clock', build: (b) => bedsideTable(b), tags: ['bedroom', 'table'] },
  'dressing-table': { about: 'dressing table with three mirrors and a stool', build: (b) => dressingTable(b), spots: [seat(0, 0.45, -0.42, Math.PI)], tags: ['bedroom', 'table'] },
  'dowry-chest': { about: 'painted dowry chest 1 m with brass bands, node lid', build: (b) => dowryChest(b), tags: ['bedroom', 'storage'] },
  'toy-box': { about: 'toy box with bear and ball, node lid', build: (b) => toyBox(b), tags: ['children', 'storage'] },
  'floor-toys': { about: 'blocks, a truck and rails on the floor', build: (b) => floorToys(b), breaksAt: 0.5, mass: 1, tags: ['children', 'small'] },
  'pupil-desk': { about: 'desk of a pupil with shelf, books and pencils', build: (b, { seed }) => pupilDesk(b, { seed }), tags: ['children', 'table'] },
  'shoe-cabinet': { about: 'narrow shoe cabinet with three tilting fronts and a key bowl', build: (b) => shoeCabinet(b), tags: ['hall', 'storage'] },
  'hall-mirror': { about: 'mirror 0.55 x 1.5 m in a gilded frame, back at z = 0', build: (b) => hallMirror(b), spots: [stand('mirror', -0.7)], tags: ['hall', 'wall'] },
  'coat-stand': { about: 'coat stand with coat, hat and bag', build: (b, { seed }) => coatStand(b, { seed }), breaksAt: 1, mass: 9, tags: ['hall'] },
  'umbrella-stand': { about: 'stand with three umbrellas', build: (b) => umbrellaStand(b), breaksAt: 1, mass: 4, tags: ['hall'] },
  'door-mat': { about: 'door mat 0.7 x 0.42 m', build: (b) => doorMat(b), tags: ['hall', 'floor'] },
};
