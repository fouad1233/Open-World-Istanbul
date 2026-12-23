/** Clothes, barber, jeweller, carpets, books, electronics, hardware, toys, weapons, ceramics. */
import type { PropSet } from '../types.ts';
import { garment } from './bedroom.ts';
import { carpet, television } from './living.ts';
import { mosaicLamp } from './decor.ts';
import { bottle, goodsRow, packet } from './goods.ts';
import { shopShelf } from './shop.ts';
import { type B, behind, board, fronts, legs, moving, panel, pick, plain, rod, seat, shell, stand, turned } from './parts.ts';

const front = stand('shelf', -0.7, 'pickup');

/** Clothes rail on wheels, full of shirts and coats. */
export function clothesRack(b: B, o: { w?: number; seed?: number; sort?: 'mixed' | 'dress' } = {}): void {
  const { w = 1.3, seed = 0, sort = 'mixed' } = o, h = 1.55, d = 0.46;
  b.collideBox(w, h, d);
  if (plain(b, ['fabric', '#54667a', w - 0.1, 0.9, 0.42, 0, 0.55], ['chrome', undefined, w, 0.03, 0.03, 0, h])) return;
  b.mat('chrome');
  rod(b, [[-w / 2, 0.08, 0], [-w / 2, h, 0], [w / 2, h, 0], [w / 2, 0.08, 0]], 0.014, 7);
  for (const s of [-1, 1]) b.box(0.03, 0.03, d, { x: (s * w) / 2, y: 0.07 });
  b.box(w, 0.02, 0.02, { y: 0.2 }).mat('rubber');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.022, 0.06, 0.06, { x: (x * w) / 2, y: 0.008, z: z * (d / 2 - 0.04), bevel: 0.015 });
  const n = Math.round(w / 0.075);
  for (let i = 0; i < n; i++) garment(b, -w / 2 + 0.07 + (i * (w - 0.14)) / (n - 1), h, 0, seed + Math.floor(i / 3) * 2, sort === 'dress' ? 1.1 : 0.72 + (Math.floor(i / 3) % 3) * 0.12);
}

/** Low table with folded pullovers and trousers in stacks. */
export function clothesTable(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 1.4, seed = 0 } = o, d = 0.8, h = 0.78;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-light', undefined, w, 0.05, d, 0, h - 0.05], ['fabric', '#54667a', w - 0.1, 0.14, d - 0.1, 0, h])) return;
  b.mat('wood-light', '#c9a87a');
  legs(b, w - 0.06, d - 0.06, h - 0.04, 0.06);
  board(b, w, 0.045, d, 0, h - 0.045);
  board(b, w - 0.12, 0.025, d - 0.12, 0, 0.22);
  goodsRow(b, 'folded', w - 0.08, 0.3, 0.34, seed, h, -d / 2 + 0.04);
  b.at({ ry: Math.PI }, () => goodsRow(b, 'folded', w - 0.08, 0.3, 0.34, seed + 1, h, -d / 2 + 0.04));
  goodsRow(b, 'shoes', w - 0.2, 0.2, 0.3, seed + 2, 0.245, -0.2);
}

/** Shop-window figure in clothes; man, woman or child. */
export function mannequin(b: B, o: { kind?: 'man' | 'woman' | 'child'; top?: string; bottom?: string; skin?: string; dress?: boolean } = {}): void {
  const { kind = 'woman', top = '#b8322a', bottom = '#2f3f57', skin = '#e8e2d8', dress = kind === 'woman' } = o, k = kind === 'child' ? 0.66 : kind === 'man' ? 1.03 : 0.98;
  b.collideCylinder(0.22, 1.8 * k);
  if (plain(b, ['fabric', top, 0.4 * k, 1.5 * k, 0.24 * k, 0, 0.1])) return;
  b.mat('metal-painted', '#c2c7ca').cylinder(0.17 * k, 0.012, { segments: 20 }).cylinder(0.009, 0.5 * k, { z: 0.05, segments: 6 });
  const wide = kind === 'man' ? 1.16 : 1;
  b.at({ y: 0.012, s: k }, (c) => {
    const ring = (y: number, rx: number, rz: number, z = 0): { z: number; outline: Array<[number, number]> } => ({ z: -y, outline: Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.cos(a) * rx, Math.sin(a) * rz + z] as [number, number]; }) });
    const body = (parts: ReadonlyArray<ReturnType<typeof ring>>): void => void c.at({ rx: Math.PI / 2 }, () => c.loft([...parts].reverse(), { smooth: true }));
    if (dress) {
      c.mat('plastic', skin);
      for (const s of [-1, 1]) c.tube([[s * 0.06, 0.02, 0.02], [s * 0.065, 0.45, 0.01], [s * 0.075, 0.75, 0]], 0.042, { segments: 8 });
      c.mat('fabric', top);
      body([ring(0.58, 0.24, 0.17), ring(0.8, 0.2, 0.14), ring(1.02, 0.115, 0.09), ring(1.2, 0.155, 0.11, -0.01), ring(1.36, 0.15, 0.085), ring(1.42, 0.07, 0.06)]);
      c.mat('leather', '#26211f').at(0, 1.0, 0, () => c.cylinder(0.122, 0.035, { segments: 14 }));
    } else {
      c.mat('fabric', bottom);
      for (const s of [-1, 1]) c.tube([[s * 0.085, 0.04, 0.02], [s * 0.085, 0.48, 0.005], [s * 0.08, 0.84, 0]], 0.076 * wide, { segments: 9 });
      body([ring(0.78, 0.165 * wide, 0.12), ring(0.96, 0.155 * wide, 0.11)]);
      c.mat('fabric', top);
      body([ring(0.88, 0.172 * wide, 0.125), ring(1.05, 0.15 * wide, 0.112), ring(1.25, 0.18 * wide, 0.125, -0.005), ring(1.4, 0.17 * wide, 0.09), ring(1.46, 0.07, 0.065)]);
      c.mat('leather', '#3a2a20');
      for (const s of [-1, 1]) c.box(0.085, 0.06, 0.25, { x: s * 0.088, z: -0.04, bevel: 0.02 });
    }
    for (const s of [-1, 1]) {
      c.mat('fabric', top);
      rod(c, [[s * 0.15 * wide, 1.38, 0], [s * 0.22 * wide, 1.22, 0.01], [s * 0.235 * wide, dress ? 1.14 : 1.08, 0]], 0.046, 8);
      c.mat('plastic', skin);
      rod(c, [[s * 0.235 * wide, 1.15, 0], [s * 0.24 * wide, 1.05, -0.01], [s * 0.21 * wide, 0.86, -0.09 * (s + 1.2)]], 0.03, 7);
      c.sphere(0.036, { x: s * 0.21 * wide, y: 0.8, z: -0.09 * (s + 1.2), segments: 7, squash: 1.4 });
    }
    c.mat('plastic', skin).cylinder(0.045, 0.12, { y: 1.42, segments: 10 }).at({ y: 1.52, s: [0.8, 1.08, 0.98] }, () => c.sphere(0.115, { segments: 14 }));
  });
}

/** Fitting room: frame, curtain on rings as node `door`, mirror, hook and stool inside. */
export function fittingRoom(b: B, o: { color?: string } = {}): void {
  const { color = '#7f2d33' } = o, w = 1.05, d = 1.1, h = 2.1;
  for (const s of [-1, 1]) b.collideBox(0.05, h, d, { x: (s * w) / 2 });
  if (plain(b, ['white', '#e9e2d0', w, h, d])) return;
  b.mat('wood-painted', '#e9e2d0');
  for (const s of [-1, 1]) b.box(0.05, h, d, { x: (s * w) / 2, bevel: 0.004 });
  b.box(w, h, 0.04, { z: d / 2 - 0.02 }).box(w + 0.05, 0.12, 0.05, { y: h - 0.12, z: -d / 2 + 0.025 });
  b.mat('chrome', '#d3dadd').box(0.55, 1.5, 0.006, { y: 0.35, z: d / 2 - 0.044 }).mat('brass').box(0.05, 0.05, 0.05, { x: w / 2 - 0.05, y: 1.65 });
  b.at({ x: w / 2 - 0.12, y: 0, z: 0.1 }, (c) => garment(c, 0, 1.7, 0, 4, 0.8));
  b.mat('wood-dark').cylinder(0.15, 0.03, { x: -0.3, y: 0.42, z: 0.28, segments: 14 }).cylinder(0.02, 0.42, { x: -0.3, z: 0.28, segments: 7 }).cylinder(0.13, 0.015, { x: -0.3, z: 0.28, segments: 12 });
  b.mat('brass').at({ x: -w / 2, y: h - 0.17, z: -d / 2 + 0.03, rz: -Math.PI / 2 }, (c) => c.cylinder(0.01, w, { segments: 6 }));
  moving(b, 'door', [w / 2 - 0.04, 0.12, -d / 2 + 0.03], (c) => {
    c.mat('fabric', color);
    const n = 16, cw = 0.55, pos: number[] = [], idx: number[] = [];
    for (const y of [0, h - 0.32]) for (let i = 0; i <= n; i++) pos.push(-(i / n) * cw, y, i % 2 ? 0.03 : -0.03);
    for (let i = 0; i < n; i++) idx.push(i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2, i + 1, i + n + 1, i, i + n + 2, i + n + 1, i + 1);
    c.mesh(pos, idx, { smooth: true });
  });
}

/** Barber's chair: leather, chrome foot rest, head rest; it turns as node `chair`. */
export function barberChair(b: B, o: { color?: string } = {}): void {
  const { color = '#7a1f22' } = o;
  b.collideCylinder(0.36, 0.55).collideBox(0.6, 0.65, 0.16, { y: 0.55, z: 0.3 });
  if (plain(b, ['leather', color, 0.6, 0.55, 0.66], ['leather', color, 0.5, 0.65, 0.14, 0, 0.55, 0.3])) return;
  b.mat('metal-painted', '#c2c7ca').cylinder(0.32, 0.03, { segments: 24 }).cylinder(0.3, 0.02, { y: 0.03, top: 0.12, segments: 24 }).cylinder(0.07, 0.32, { y: 0.04, segments: 14 });
  moving(b, 'chair', [0, 0.34, 0], (c) => {
    c.mat('chrome').box(0.5, 0.05, 0.5);
    c.mat('leather', color).box(0.52, 0.15, 0.54, { y: 0.05, round: 0.05 }).at({ y: 0.16, z: 0.27, rx: 0.2 }, () => { c.box(0.5, 0.56, 0.12, { round: 0.05 }).box(0.28, 0.15, 0.1, { y: 0.62, z: -0.01, round: 0.045 }); c.mat('chrome').box(0.05, 0.2, 0.02, { y: 0.48, z: 0.045 }); });
    for (const s of [-1, 1]) { c.mat('chrome'); rod(c, [[s * 0.3, 0.08, 0.22], [s * 0.3, 0.32, 0.22], [s * 0.3, 0.32, -0.2], [s * 0.3, 0.1, -0.24]], 0.016, 7); c.mat('leather', color).box(0.08, 0.05, 0.4, { x: s * 0.3, y: 0.31, z: 0, round: 0.022 }); }
    c.mat('chrome');
    for (const s of [-1, 1]) rod(c, [[s * 0.16, 0.03, -0.24], [s * 0.16, -0.18, -0.42]], 0.013);
    c.at({ y: -0.21, z: -0.46, rx: 0.35 }, () => c.box(0.42, 0.02, 0.2, { bevel: 0.006 }));
  });
}

/** Barber's place: shelf with bottles, brushes and combs, large mirror with lamps, basin; back at z = +0.25. */
export function barberStation(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 1.4, color = '#4a3226' } = o, d = 0.5, h = 0.82, k = d / 2;
  b.collideBox(w, h, d);
  for (const s of [-1, 1]) b.light([s * (w / 2 - 0.08), 1.6, 0], { color: '#ffe6c4', intensity: 1.2, range: 2.6, when: 'always' });
  if (plain(b, ['wood-dark', color, w, h, d], ['chrome', '#d3dadd', w - 0.2, 1, 0.03, 0, h + 0.15, k - 0.03])) return;
  b.mat('wood-dark', color).box(w, 0.6, d - 0.06, { y: 0.12, z: 0.03 });
  fronts(b, w - 0.02, 0.58, 3, { mat: 'wood-dark', tint: color, y: 0.13, z: -d / 2 + 0.041, handle: 'knob' });
  b.mat('marble', '#e4ded2').box(w + 0.02, 0.04, d, { y: h - 0.04, bevel: 0.006 }).box(w + 0.02, 0.08, 0.02, { y: h, z: k - 0.01 });
  b.mat('white').at({ y: h - 0.005 }, (c) => c.cylinder(0.17, 0.025, { segments: 20 })).mat('white', '#dfe6e6').cylinder(0.145, 0.003, { y: h + 0.021, segments: 18 }).mat('chrome');
  rod(b, [[0, h, 0.2], [0, h + 0.16, 0.2], [0, h + 0.18, 0.1], [0, h + 0.13, 0.07]], 0.011, 7);
  b.mat('brass').box(w - 0.24, 1.02, 0.02, { y: h + 0.16, z: k - 0.012, bevel: 0.008 }).mat('chrome', '#d3dadd').box(w - 0.3, 0.96, 0.004, { y: h + 0.19, z: k - 0.024 });
  for (const s of [-1, 1]) b.mat('brass').box(0.05, 0.12, 0.03, { x: s * (w / 2 - 0.06), y: h + 0.68, z: k - 0.015 }).mat('led-white', '#ffeccc').sphere(0.05, { x: s * (w / 2 - 0.06), y: h + 0.8, z: k - 0.06, segments: 10 }).sphere(0.05, { x: s * (w / 2 - 0.06), y: h + 0.52, z: k - 0.06, segments: 10 });
  const T = ['#d8a03a', '#4a8fae', '#7fae5a', '#e8e2d2', '#b8322a'];
  for (let i = 0; i < 5; i++) bottle(b, 0.024, 0.15 + (i % 3) * 0.03, -w / 2 + 0.1 + i * 0.065, h, 0.15, T[i]!, '#c9ccce', '#f1ead8');
  b.mat('glass', '#a9d0dc').cylinder(0.035, 0.15, { x: w / 2 - 0.12, y: h, z: 0.13, segments: 10 }).mat('black');
  for (let i = 0; i < 3; i++) b.at({ x: w / 2 - 0.13 + i * 0.012, y: h + 0.02, z: 0.13, rz: 0.12 - i * 0.12 }, (c) => c.box(0.022, 0.19, 0.004));
  b.mat('fabric', '#f4f1ea').box(0.24, 0.09, 0.16, { x: w / 2 - 0.3, y: h, z: 0.13, bevel: 0.02 }).mat('chrome').box(0.17, 0.008, 0.016, { x: -0.3, y: h, z: -0.13, ry: 0.4 }).mat('black').box(0.05, 0.04, 0.17, { x: 0.32, y: h, z: -0.12, ry: 0.5, bevel: 0.012 });
}

/** Barber's pole, lit from inside, for the wall beside the door; back at z = 0. */
export function barberPole(b: B): void {
  if (plain(b, ['led-white', '#e8d0d0', 0.14, 0.7, 0.14, 0, 0, -0.12])) return;
  b.mat('chrome').cylinder(0.075, 0.08, { z: -0.13, segments: 14 }).cylinder(0.075, 0.08, { y: 0.6, z: -0.13, segments: 14 }).dome(0.07, { y: 0.68, z: -0.13, rise: 0.05, segments: 14 });
  for (const y of [0.03, 0.63]) b.box(0.05, 0.03, 0.1, { y, z: -0.04 });
  moving(b, 'light', [0, 0.08, -0.13], (c) => {
    c.mat('led-white', '#f4f1ea').cylinder(0.055, 0.52, { segments: 16, caps: false });
    for (const [k, tint] of [[0, '#d8302a'], [Math.PI, '#2f5fb0']] as const) { c.mat('led-white', tint); const pos: number[] = [], idx: number[] = [], n = 26; for (let i = 0; i <= n; i++) { const a = -(k + i * 0.42), y = (i / n) * 0.46; pos.push(Math.cos(a) * 0.0562, y, Math.sin(a) * 0.0562, Math.cos(a) * 0.0562, y + 0.055, Math.sin(a) * 0.0562); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } c.mesh(pos, idx, { smooth: true }); }
  });
}

/** Jeweller's window: velvet steps with necklace busts, rows of gold bracelets and rings, warm lamps. */
export function jewellerWindow(b: B, o: { w?: number } = {}): void {
  const { w = 1.6 } = o, d = 0.6, h = 1.95, y0 = 0.7;
  b.collideBox(w, h, d);
  b.light([0, 1.6, -0.1], { color: '#ffe0a0', intensity: 2, range: 2.6, when: 'always' });
  if (plain(b, ['gold', undefined, w, h - y0, d - 0.1, 0, y0], ['wood-dark', undefined, w, y0, d])) return;
  b.mat('wood-dark').box(w, y0, d, { bevel: 0.006 }).box(w, 0.2, d, { y: h - 0.2, bevel: 0.006 }).box(w, h - y0 - 0.2, 0.02, { y: y0, z: d / 2 - 0.01 }).mat('brass').box(w + 0.01, 0.03, d + 0.01, { y: y0 - 0.03 }).box(w + 0.01, 0.02, d + 0.01, { y: h - 0.2 });
  for (const s of [-1, 1]) b.box(0.025, h - y0 - 0.2, 0.025, { x: s * (w / 2 - 0.0125), y: y0, z: -d / 2 + 0.0125 });
  const V = '#5a1a2a';
  b.mat('fabric', V).box(w - 0.02, h - y0 - 0.2, 0.01, { y: y0, z: d / 2 - 0.025 });
  for (let r = 0; r < 3; r++) b.mat('fabric', V).box(w - 0.03, 0.1 + r * 0.16, 0.17, { y: y0, z: -0.16 + r * 0.17 });
  const n = Math.round(w / 0.2);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    // Rings in a pad.
    b.mat('fabric', '#efe6d8').at({ x, y: y0 + 0.1, z: -0.16, rx: -0.25 }, (c) => { c.box(w / n - 0.03, 0.02, 0.13, { bevel: 0.006 }); for (let k = 0; k < 6; k++) c.mat('gold').at({ x: -0.045 + (k % 3) * 0.045, y: 0.012, z: k < 3 ? -0.03 : 0.03, rx: Math.PI / 2 }, () => c.cylinder(0.011, 0.005, { segments: 9 })); });
    // Bracelets on a roll.
    b.mat('fabric', '#efe6d8').at({ x: x - w / n / 2 + 0.02, y: y0 + 0.31, z: 0.0, rz: -Math.PI / 2 }, (c) => { c.cylinder(0.036, w / n - 0.04, { segments: 10 }); for (let k = 0; k < 6; k++) c.mat('gold').cylinder(0.042, 0.009, { y: 0.016 + k * ((w / n - 0.07) / 6), segments: 12 }); });
    // Necklace on a small bust.
    b.mat('fabric', i % 2 ? '#efe6d8' : '#26211f').at({ x, y: y0 + 0.42, z: 0.16, rx: 0.12 }, (c) => {
      c.box(0.15, 0.2, 0.05, { taper: [0.36, 0.8], bevel: 0.016 });
      c.mat('gold');
      for (const [q, k] of [[0.05, 1], [0.035, 0]] as const) for (let j = 0; j <= 6; j++) { const a = Math.PI + (j / 6) * Math.PI; c.sphere(0.0075, { x: Math.cos(a) * q, y: 0.14 + Math.sin(a) * (0.06 + k * 0.03), z: -0.031, segments: 5 }); }
      c.mat('led-green', i % 3 === 0 ? '#c8203a' : i % 3 === 1 ? '#2a9a5a' : '#e8f0ff').sphere(0.011, { y: 0.036, z: -0.034, segments: 6 });
    });
  }
  b.mat('gold');
  for (let i = 0; i < n * 2; i++) b.at({ x: -w / 2 + 0.06 + i * ((w - 0.12) / (n * 2 - 1)), y: h - 0.24, z: 0.2 }, (c) => c.box(0.012, 0.2 + (i % 3) * 0.03, 0.004, { y: -0.2 - (i % 3) * 0.03 }).sphere(0.012, { y: -0.21 - (i % 3) * 0.03, segments: 6 }));
  b.mat('led-white', '#ffe6b0').box(w - 0.1, 0.012, 0.04, { y: h - 0.213, z: -0.1 }).mat('glass', '#dfeaec').box(w - 0.04, h - y0 - 0.2, 0.006, { y: y0, z: -d / 2 + 0.008 });
}

/** Pile of folded carpets with one hanging over the edge. */
export function carpetPile(b: B, o: { seed?: number } = {}): void {
  const { seed = 0 } = o, w = 1.3, d = 0.85, T = ['#8f2a26', '#24405a', '#a8642a', '#3a5a48', '#6a2a3a', '#c0a070'];
  b.collideBox(w, 0.72, d);
  if (plain(b, ['carpet', T[0], w, 0.72, d])) return;
  let y = 0;
  for (let i = 0; i < 9; i++) {
    const cw = w - ((i * 37 + seed * 11) % 5) * 0.035, cd = d - ((i * 23) % 4) * 0.03, t = pick(T, i * 5 + seed);
    b.mat(i % 3 === 2 ? 'kilim' : 'carpet', i % 3 === 2 ? undefined : t).box(cw, 0.07, cd, { y, x: ((i * 13) % 5 - 2) * 0.012, round: 0.03 });
    b.mat('carpet', '#dcc79a').box(cw - 0.06, 0.008, 0.006, { y: y + 0.031, z: -cd / 2 - 0.002 });
    y += 0.074;
  }
  b.at({ y, ry: Math.PI / 2 }, (c) => carpet(c, { w: d + 0.02, d: 0.8, color: pick(T, seed + 1) }));
  b.at({ y: y + 0.005, z: -d / 2 - 0.012, rx: -Math.PI / 2 }, (c) => c.mat('carpet', pick(T, seed + 1)).box(0.8, 0.01, 0.42, { z: -0.21 }).mat('carpet', '#dcc79a').box(0.7, 0.004, 0.03, { y: 0.009, z: -0.08 }).box(0.7, 0.004, 0.03, { y: 0.009, z: -0.34 }));
}

/** Standing rolls of carpet in the corner of the shop. */
export function carpetRolls(b: B, o: { seed?: number } = {}): void {
  const { seed = 0 } = o;
  b.collideBox(0.9, 1.8, 0.45);
  if (plain(b, ['carpet', '#8f2a26', 0.9, 1.8, 0.42])) return;
  for (let i = 0; i < 6; i++) {
    const h = 1.5 + ((i * 7 + seed) % 5) * 0.12, t = pick(['#8f2a26', '#24405a', '#a8642a', '#3a5a48', '#6a2a3a'], i + seed), r = 0.105 + (i % 3) * 0.012;
    b.at({ x: -0.32 + (i % 3) * 0.3 + (i > 2 ? 0.08 : 0), z: i > 2 ? 0.1 : -0.1, rz: ((i % 3) - 1) * 0.02, rx: -0.03 }, (c) => { c.mat('carpet', t).cylinder(r, h, { segments: 14 }).mat('carpet', '#dcc79a').cylinder(r * 0.98, 0.002, { y: h, segments: 14 }).tint(t).cylinder(r * 0.8, 0.003, { y: h + 0.001, segments: 14 }).tint('#dcc79a').cylinder(r * 0.55, 0.004, { y: h + 0.001, segments: 12 }).mat('black').cylinder(r * 0.2, 0.005, { y: h + 0.001, segments: 8 }); c.mat('fabric', '#e6dcc0').cylinder(r * 1.02, 0.03, { y: h * 0.3, segments: 14, caps: false }).cylinder(r * 1.02, 0.03, { y: h * 0.75, segments: 14, caps: false }); });
  }
}

/** Carpet that hangs on the wall; back at z = 0, lower edge at y = 0. */
export function wallCarpet(b: B, o: { w?: number; h?: number; seed?: number } = {}): void {
  const { w = 1.3, h = 2, seed = 0 } = o;
  if (plain(b, ['carpet', '#8f2a26', w, h, 0.02, 0, 0, -0.01])) return;
  b.mat('wood-dark').box(w + 0.1, 0.03, 0.025, { y: h + 0.03, z: -0.0125 });
  b.at({ y: h / 2 + 0.035, z: -0.003, rx: -Math.PI / 2, ry: 0 }, (c) => c.at({ ry: Math.PI / 2 }, () => carpet(c, { w: h - 0.07, d: w, ...pick([{}, { color: '#24405a', border: '#7f2a26' }, { color: '#a8642a', border: '#3a2a20' }, { color: '#3a5a48', border: '#6a2a22' }], seed) })));
}

/** Table of the bookshop with new books lying and standing. */
export function bookTable(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 1.4, seed = 0 } = o, d = 0.8, h = 0.78;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', undefined, w, h, d], ['paper', '#d8b48a', w - 0.1, 0.12, d - 0.1, 0, h])) return;
  b.mat('wood-dark');
  legs(b, w - 0.06, d - 0.06, h - 0.04, 0.06);
  board(b, w, 0.04, d, 0, h - 0.04);
  b.box(w - 0.1, 0.1, d - 0.1, { y: h - 0.14 });
  const T = ['#7b2f2a', '#2c4660', '#d8cba6', '#3f5a44', '#cf9b3a', '#23262b', '#8f4b5f', '#5f7f8d', '#e8e2d2', '#c8452f'], nx = Math.round(w / 0.2);
  for (let r = 0; r < 3; r++) for (let i = 0; i < nx; i++) {
    const x = -w / 2 + (i + 0.5) * (w / nx), z = -0.26 + r * 0.26, n = 2 + ((i * 5 + r * 3 + seed) % 5), t = pick(T, i * 3 + r + seed);
    for (let k = 0; k < n; k++) b.mat('paper', t).box(0.145, 0.022, 0.21, { x: x + ((k * 7) % 3) * 0.003, y: h + k * 0.023, z, ry: ((k * 5) % 3 - 1) * 0.03, skip: 'b' });
    b.tint(pick(['#f4f1e8', '#26282c', '#f0d070'], i + r));
    b.box(0.1, 0.001, 0.03, { x, y: h + n * 0.023 - 0.001, z: z - 0.05, skip: 'b' }).tint(pick(T, i + r * 4 + 3)).box(0.09, 0.001, 0.075, { x, y: h + n * 0.023 - 0.001, z: z + 0.04, skip: 'b' });
  }
}

/** Wall of televisions in an electronics shop, all show the match. */
export function televisionWall(b: B, o: { columns?: number; rows?: number } = {}): void {
  const { columns = 2, rows = 2 } = o, w = 1.15, h = 0.76;
  b.collideBox(columns * w, rows * h + 0.5, 0.3);
  if (plain(b, ['black', undefined, columns * w, rows * h, 0.2, 0, 0.5])) return;
  b.mat('white', '#e4e8ea').box(columns * w + 0.1, 0.45, 0.4, { bevel: 0.006 }).mat('metal-painted', '#3b4045').box(columns * w + 0.1, rows * h + 0.5, 0.05, { z: 0.17 });
  goodsRow(b, 'gadgets', columns * w - 0.1, 0.26, 0.2, 2, 0.45, -0.17);
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) b.at((c - (columns - 1) / 2) * w, 0.72 + r * h, 0.12, () => television(b, { w: 1.06, foot: false }));
}

/** Glass cabinet with telephones on stands, lit. */
export function phoneCabinet(b: B, o: { w?: number } = {}): void {
  const { w = 1.2 } = o, d = 0.5, h = 1;
  b.collideBox(w, h, d);
  b.light([0, 0.95, -0.3], { color: '#eaf4ff', intensity: 0.9, range: 2, when: 'always' });
  if (plain(b, ['white', '#e4e8ea', w, h, d])) return;
  b.mat('white', '#e4e8ea').box(w, 0.6, d, { y: 0.04, bevel: 0.006 }).mat('black').box(w - 0.06, 0.04, d - 0.06).mat('chrome');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.014, h - 0.64, 0.014, { x: x * (w / 2 - 0.007), y: 0.64, z: z * (d / 2 - 0.007) });
  b.mat('glass', '#dfeaec').box(w, 0.008, d, { y: h - 0.008 }).box(w - 0.02, h - 0.65, 0.006, { y: 0.64, z: -d / 2 + 0.006 }).box(w - 0.02, 0.006, d - 0.14, { y: 0.82, z: 0.05 });
  const n = Math.round(w / 0.12);
  for (let i = 0; i < n * 2; i++) {
    const top = i >= n, x = -w / 2 + ((i % n) + 0.5) * (w / n);
    b.at({ x, y: top ? 0.826 : 0.64, z: top ? 0.06 : -0.08, rx: 0.35 }, (c) => { c.mat('plastic', pick(['#26282c', '#e8e8e4', '#5f7fa0', '#d8c0a8'], i)).box(0.072, 0.145, 0.009, { bevel: 0.003 }).mat('led-white', pick(['#4a78c8', '#c85a8a', '#4aa88a', '#d89a3a', '#6a5ac8'], i)); panel(c, 0.064, 0.132, 0, 0.006, -0.0052); });
  }
  b.mat('led-white').box(w - 0.06, 0.008, 0.02, { y: h - 0.02, z: d / 2 - 0.03 });
}

/** Washing machine, small fridge and ovens side by side with price cards, for the electronics shop. */
export function applianceRow(b: B): void {
  b.collideBox(1.9, 0.86, 0.6);
  if (plain(b, ['white', undefined, 1.9, 0.86, 0.6])) return;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.64, tint = ['#f1f1ee', '#b9bec2', '#2b2d31'][i]!;
    b.mat('white', tint).box(0.6, 0.85, 0.58, { x, bevel: 0.012 }).mat('black');
    panel(b, 0.2, 0.05, x - 0.1, 0.75, -0.2915);
    b.at({ x, y: 0.4, z: -0.29, rx: -Math.PI / 2 }, (c) => c.mat('chrome').torus(0.17, 0.018, { y: -0.01, segments: 20 }).mat('glass-dark').dome(0.15, { rise: 0.03, segments: 16 }));
    b.mat('paper', '#f4d03a').box(0.16, 0.11, 0.003, { x: x + 0.18, y: 0.86, z: -0.2 }).mat('plastic', '#d8302a');
    panel(b, 0.11, 0.04, x + 0.18, 0.89, -0.203);
  }
}

/** Hardware wall: perforated board with hand tools and coils; back at z = 0, lower edge at y = 0. */
export function hardwareWall(b: B, o: { w?: number; h?: number; seed?: number } = {}): void {
  const { w = 1.6, h = 1.2, seed = 0 } = o;
  if (plain(b, ['metal-painted', '#8a9298', w, h, 0.03, 0, 0, -0.015])) return;
  b.mat('metal-painted', '#8a9298').box(w, h, 0.02, { z: -0.01, bevel: 0.004 }).mat('black');
  for (let j = 0; j < 9; j++) for (let i = 0; i < 14; i++) panel(b, 0.007, 0.007, -w / 2 + 0.06 + (i * (w - 0.12)) / 13, 0.06 + (j * (h - 0.12)) / 8, -0.0205);
  const nx = Math.round(w / 0.2), ny = Math.round(h / 0.4);
  for (let r = 0; r < ny; r++) for (let i = 0; i < nx; i++) b.at({ x: -w / 2 + (i + 0.5) * (w / nx), y: h - 0.05 - (r * (h - 0.06)) / ny, z: -0.034 }, (c) => tool(c, i + r * nx + seed));
}

/** One hand tool that hangs from y = 0: hammer, wrench, saw, pliers, screwdriver, spirit level, coil, spade. */
export function tool(b: B, index: number): void {
  const wood = (): B => b.mat('wood-light', '#c49a5a'), steel = (): B => b.mat('metal-painted', '#b2b7ba');
  steel().box(0.008, 0.012, 0.03, { y: -0.006, z: 0.012 });
  switch (index % 8) {
    case 0: wood().box(0.026, 0.27, 0.02, { y: -0.3, bevel: 0.006 }); steel().box(0.12, 0.032, 0.03, { y: -0.045, bevel: 0.006 }); break;
    case 1: b.mat('chrome').box(0.022, 0.2, 0.01, { y: -0.23, bevel: 0.003 }).box(0.055, 0.035, 0.011, { y: -0.035, bevel: 0.008 }).box(0.045, 0.035, 0.011, { y: -0.26, bevel: 0.008 }); break;
    case 2: wood().box(0.1, 0.1, 0.022, { y: -0.1, bevel: 0.02 }); steel().at({ y: -0.1 }, () => b.box(0.1, 0.24, 0.003, { y: -0.24, taper: [2, 1] })); b.mat('metal-painted', '#b2b7ba'); break;
    case 3: b.mat('plastic', '#c8352b').at({ rz: 0.16, y: -0.21 }, () => b.box(0.018, 0.13, 0.014, { bevel: 0.005 })).at({ rz: -0.16, y: -0.21 }, () => b.box(0.018, 0.13, 0.014, { bevel: 0.005 })); steel().box(0.04, 0.075, 0.013, { y: -0.085, taper: [0.5, 1], bevel: 0.004 }); break;
    case 4: b.mat('plastic', '#e2b32c').box(0.03, 0.1, 0.03, { y: -0.11, bevel: 0.01 }); steel().cylinder(0.004, 0.14, { y: -0.25, segments: 6 }); break;
    case 5: b.mat('metal-painted', '#d8a02c').box(0.05, 0.34, 0.022, { y: -0.35, bevel: 0.003 }).mat('led-green', '#b8e04a').box(0.02, 0.05, 0.024, { y: -0.2 }); break;
    case 6: for (const k of [0, 1, 2]) b.mat('plastic', pick(['#d8742a', '#2f6fb0', '#26282c'], index >> 3)).at({ y: -0.1, z: -0.004 - k * 0.012, rx: Math.PI / 2 }, () => b.torus(0.07, 0.009, { segments: 14 })); break;
    default: wood().cylinder(0.013, 0.16, { y: -0.17, segments: 7 }); steel().box(0.09, 0.15, 0.006, { y: -0.31, bevel: 0.002, taper: [1, 1] });
  }
}

/** Wall of weapons in the hunting shop: rifles in a rack, pistols and knives behind; back at z = 0. */
export function weaponWall(b: B, o: { w?: number } = {}): void {
  const { w = 1.8 } = o, h = 1.5;
  if (plain(b, ['wood-dark', undefined, w, h, 0.05, 0, 0, -0.025])) return;
  b.mat('wood-dark').box(w, h, 0.03, { z: -0.015 }).mat('fabric', '#2f4a3a').box(w - 0.1, h - 0.1, 0.006, { y: 0.05, z: -0.033 }).mat('wood-dark').box(w + 0.04, 0.05, 0.08, { y: h, z: -0.04, bevel: 0.01 });
  for (let i = 0; i < 5; i++) b.at({ x: 0, y: 0.32 + i * 0.17, z: -0.07 }, (c) => {
    for (const s of [-0.36, 0.3]) c.mat('wood-dark', '#8a5a34').box(0.03, 0.05, 0.08, { x: s, y: -0.035, z: 0.0, bevel: 0.006 });
    rifle(c, i);
  });
  for (let i = 0; i < 5; i++) b.at({ x: -w / 2 + 0.2 + (i * (w - 0.4)) / 4, y: 1.24, z: -0.045 }, (c) => (i % 2 ? huntingKnife(c) : pistol(c)));
}
function rifle(b: B, i: number): void {
  const stock = pick(['#6b4022', '#26282c', '#8a5a30'], i);
  b.mat('wood-dark', stock).at({ x: 0.42, y: -0.03, rz: 0.12 }, (c) => c.box(0.3, 0.09, 0.035, { x: 0.05, y: -0.03, bevel: 0.012, taper: [0.94, 1] })).box(0.2, 0.05, 0.034, { x: 0.22, y: -0.015, bevel: 0.01 }).box(0.32, 0.034, 0.032, { x: -0.14, y: -0.02, bevel: 0.01 });
  b.mat('iron-black').box(0.2, 0.042, 0.03, { x: 0.1, y: 0.008, bevel: 0.006 });
  for (const k of i % 2 ? [-0.012, 0.012] : [0]) b.at({ x: 0, y: 0.026, z: k, rz: Math.PI / 2 }, (c) => c.cylinder(0.0105, 0.72, { segments: 7 }));
  b.box(0.05, 0.004, 0.012, { x: 0.17, y: -0.045 }).box(0.005, 0.035, 0.012, { x: 0.145, y: -0.045 });
  if (i % 3 === 0) b.at({ x: 0.2, y: 0.075, rz: Math.PI / 2 }, (c) => c.cylinder(0.018, 0.24, { segments: 9 }).cylinder(0.026, 0.05, { y: 0.22, segments: 9 })).box(0.02, 0.03, 0.016, { x: 0.12, y: 0.045 });
}
function pistol(b: B): void {
  b.mat('iron-black').box(0.17, 0.034, 0.026, { bevel: 0.005 }).at({ x: 0.062, y: 0.01, rz: 0.22 }, (c) => c.box(0.042, 0.1, 0.028, { y: -0.1, bevel: 0.006 })).box(0.045, 0.004, 0.01, { x: 0.015, y: -0.03 }).box(0.004, 0.032, 0.01, { x: -0.006, y: -0.03 });
}
function huntingKnife(b: B): void {
  b.mat('metal-painted', '#b2b7ba').box(0.15, 0.03, 0.004, { x: -0.05, bevel: 0.001 }).mat('brass').box(0.01, 0.05, 0.02, { x: 0.03, y: -0.01 }).mat('wood-dark', '#5a3420').box(0.1, 0.028, 0.02, { x: 0.085, bevel: 0.008 });
}

/** Glass counter of the hunting shop with cartridges and knives; the seller stands at +Z. */
export function weaponCounter(b: B, o: { w?: number } = {}): void {
  const { w = 1.6 } = o, d = 0.55, h = 0.98;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', undefined, w, h, d])) return;
  b.mat('wood-dark').box(w, 0.58, d, { bevel: 0.006 }).mat('fabric', '#2f4a3a').box(w - 0.04, 0.01, d - 0.04, { y: 0.58 }).mat('brass');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.016, h - 0.59, 0.016, { x: x * (w / 2 - 0.008), y: 0.58, z: z * (d / 2 - 0.008) });
  b.box(w, 0.012, 0.016, { y: h - 0.02, z: -d / 2 + 0.008 });
  for (let i = 0; i < 6; i++) b.at({ x: -w / 2 + 0.18 + i * ((w - 0.36) / 5), y: 0.6, z: 0.08, rx: -Math.PI / 2 + 0.3 }, (c) => (i % 2 ? pistol(c) : huntingKnife(c)));
  for (let i = 0; i < 7; i++) { const x = -w / 2 + 0.14 + i * ((w - 0.28) / 6); packet(b, 0.1, 0.055, 0.07, x, 0.59, -0.16, pick(['#c8352b', '#2f6a3a', '#d8a02c'], i), '#f1ede0'); for (let k = 0; k < 4; k++) b.mat('plastic', '#c8352b').cylinder(0.009, 0.045, { x: x - 0.035 + k * 0.023, y: 0.645, z: -0.16, segments: 6 }).mat('brass').cylinder(0.0095, 0.012, { x: x - 0.035 + k * 0.023, y: 0.645, z: -0.16, segments: 6 }); }
  b.mat('glass', '#dfeaec').box(w, 0.008, d, { y: h - 0.008 }).box(w - 0.03, h - 0.6, 0.006, { y: 0.585, z: -d / 2 + 0.008 });
}

/** Shop ceiling full of mosaic lamps in all colours, as in the Grand Bazaar; y = 0 is the ceiling. */
export function lampCluster(b: B, o: { count?: number; w?: number } = {}): void {
  const { count = 10, w = 1.8 } = o, T = ['#e2543a', '#3a8fd8', '#e8a83a', '#3aa87a', '#a050c0'];
  if (plain(b, ['stained-glass', '#e8a83a', w, 0.6, 0.8, 0, -1])) return;
  b.mat('wood-dark').box(w + 0.1, 0.03, 0.9, { y: -0.03 });
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + 0.12 + ((i * 0.7549 + 0.3) % 1) * (w - 0.24), z = -0.3 + ((i * 0.5698 + 0.1) % 1) * 0.6, r = 0.08 + ((i * 5) % 4) * 0.018;
    // Every third lamp gives real light, the others only glow.
    b.at(x, -0.03, z, (c) => mosaicLamp(c, { color: T[i % 5]!, r, drop: 0.35 + ((i * 7) % 5) * 0.11, light: i % 3 === 0 }));
  }
}

/** Shelf of İznik plates and vases with a row of plates on the back wall. */
export function ceramicsShelf(b: B, o: { seed?: number } = {}): void {
  shopShelf(b, { w: 1.4, h: 1.9, wood: true, color: '#6b4429', seed: o.seed ?? 0, goods: ['ceramics'] });
}

export const STORES: PropSet = {
  'clothes-rack': { about: 'clothes rail 1.3 m full of shirts and coats', build: (b, { seed }) => clothesRack(b, { seed }), spots: [front], breaksAt: 3, mass: 30, tags: ['shop', 'clothes'] },
  'dress-rack': { about: 'clothes rail 1 m with long dresses', build: (b, { seed }) => clothesRack(b, { seed: seed + 3, w: 1, sort: 'dress' }), spots: [front], breaksAt: 3, mass: 25, tags: ['shop', 'clothes'] },
  'clothes-table': { about: 'table 1.4 m with folded pullovers, shoes below', build: (b, { seed }) => clothesTable(b, { seed }), spots: [stand('shelf', -0.75, 'pickup')], tags: ['shop', 'clothes', 'table'] },
  'clothes-shelf': { about: 'wall shelf 1.2 x 1.9 m with folded clothes and shoes', build: (b, { seed }) => shopShelf(b, { h: 1.9, seed, wood: true, color: '#c9a87a', goods: ['shoes', 'folded', 'folded', 'shoes', 'folded'] }), spots: [front], tags: ['shop', 'clothes', 'storage'] },
  'shoe-wall': { about: 'wall shelf 1.2 x 1.9 m with shoes and boots', build: (b, { seed }) => shopShelf(b, { h: 1.9, seed, color: '#f1ede4', goods: ['shoes'] }), spots: [front], tags: ['shop', 'clothes', 'storage'] },
  'mannequin-woman': { about: 'shop-window figure in a dress', build: (b, { seed }) => mannequin(b, { top: pick(['#b8322a', '#2f6a6a', '#d8a83a', '#26282c'], seed) }), breaksAt: 2, mass: 12, tags: ['shop', 'clothes'] },
  'mannequin-man': { about: 'shop-window figure in shirt and trousers', build: (b, { seed }) => mannequin(b, { kind: 'man', top: pick(['#5f7fa0', '#e8e2d2', '#54664b'], seed), bottom: pick(['#26282c', '#2f3f57', '#8a7350'], seed) }), breaksAt: 2, mass: 14, tags: ['shop', 'clothes'] },
  'mannequin-child': { about: 'shop-window figure of a child', build: (b, { seed }) => mannequin(b, { kind: 'child', top: pick(['#e2b32c', '#d8574a'], seed), bottom: '#2f5f8f' }), breaksAt: 2, mass: 8, tags: ['shop', 'clothes'] },
  'fitting-room': { about: 'fitting room 1.05 x 1.1 m, curtain is the node door, mirror inside', build: (b, { seed }) => fittingRoom(b, { color: pick(['#7f2d33', '#2f4f5f', '#8a7a3a'], seed) }), spots: [{ position: [0, 0, 0], yaw: Math.PI, pose: 'idle', kind: 'wardrobe' }], tags: ['shop', 'clothes'] },
  'barber-chair': { about: 'barber chair, turns as the node chair', build: (b, { seed }) => barberChair(b, { color: pick(['#7a1f22', '#26282c', '#2f4f46'], seed) }), spots: [seat(0, 0.53, 0), behind(0.65, 0, 'cook')], tags: ['shop', 'barber', 'seat'] },
  'barber-station': { about: 'barber shelf 1.4 m with large mirror, lamps, bottles and basin', build: (b) => barberStation(b), tags: ['shop', 'barber', 'light'] },
  'barber-pole': { about: 'lit barber pole 0.73 m, node light turns, back at z = 0', build: (b) => barberPole(b), tags: ['shop', 'barber', 'wall', 'light'] },
  'jeweller-window': { about: 'jeweller window 1.6 x 1.95 m with gold on velvet, lit', build: (b) => jewellerWindow(b), spots: [stand('window', -0.75)], tags: ['shop', 'jeweller', 'light'] },
  'carpet-pile': { about: 'pile of folded carpets 1.3 x 0.7 m', build: (b, { seed }) => carpetPile(b, { seed }), spots: [seat(0, 0.7, 0)], tags: ['shop', 'carpets'] },
  'carpet-rolls': { about: 'six standing rolls of carpet', build: (b, { seed }) => carpetRolls(b, { seed }), tags: ['shop', 'carpets'] },
  'wall-carpet': { about: 'hanging carpet 1.3 x 2 m, back at z = 0', build: (b, { seed }) => wallCarpet(b, { seed }), tags: ['shop', 'carpets', 'wall'] },
  'book-table': { about: 'bookshop table 1.4 m with piles of new books', build: (b, { seed }) => bookTable(b, { seed }), spots: [stand('shelf', -0.75, 'pickup')], tags: ['shop', 'bookshop', 'table'] },
  'book-shelf-shop': { about: 'bookshop shelf 1.2 x 2.2 m', build: (b, { seed }) => shopShelf(b, { h: 2.2, seed, wood: true, color: '#8a6a4a', goods: ['books'] }), spots: [front], tags: ['shop', 'bookshop', 'storage'] },
  'television-wall-shop': { about: 'four televisions above a base with boxes, 2.4 x 2 m', build: (b) => televisionWall(b), tags: ['shop', 'electronics', 'light'] },
  'phone-cabinet': { about: 'glass cabinet 1.2 m with lit telephones', build: (b) => phoneCabinet(b), spots: [stand('counter', -0.65), behind(0.6)], tags: ['shop', 'electronics', 'counter', 'light'] },
  'appliance-row': { about: 'three washing machines with price cards', build: (b) => applianceRow(b), tags: ['shop', 'electronics'] },
  'hardware-wall': { about: 'board 1.6 x 1.2 m with hand tools, back at z = 0', build: (b, { seed }) => hardwareWall(b, { seed }), tags: ['shop', 'hardware', 'garage', 'wall'] },
  'paint-shelf': { about: 'shelf 1.2 x 1.45 m with paint tins', build: (b, { seed }) => shopShelf(b, { h: 1.45, seed, goods: ['paint'] }), spots: [front], tags: ['shop', 'hardware', 'storage'] },
  'toy-shelf': { about: 'toy shop shelf 1.2 x 1.9 m with bears, balls and games', build: (b, { seed }) => shopShelf(b, { h: 1.9, seed, color: '#e8d25a', goods: ['toys'] }), spots: [front], tags: ['shop', 'toys', 'storage'] },
  'weapon-wall': { about: 'hunting shop wall 1.8 x 1.5 m with rifles, pistols and knives, back at z = 0', build: (b) => weaponWall(b), tags: ['shop', 'weapons', 'wall'] },
  'weapon-counter': { about: 'glass counter 1.6 m with pistols and cartridges', build: (b) => weaponCounter(b), spots: [stand('counter', -0.65), behind(0.6)], tags: ['shop', 'weapons', 'counter'] },
  'lamp-cluster': { about: 'ceiling of ten mosaic lamps, y = 0 is the ceiling', build: (b) => lampCluster(b), tags: ['shop', 'bazaar', 'light', 'ceiling'] },
  'ceramics-shelf': { about: 'shelf 1.4 x 1.9 m with İznik plates and vases', build: (b, { seed }) => ceramicsShelf(b, { seed }), spots: [front], tags: ['shop', 'bazaar', 'storage'] },
};
