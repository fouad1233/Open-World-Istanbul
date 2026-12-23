/** Bakery, butcher, greengrocer, spice bazaar, sweets, cheese and nuts. */
import type { PropSet } from '../types.ts';
import { heap, loaf, simit, spiceCone } from './goods.ts';
import { type B, behind, board, dice, fronts, moving, panel, pick, plain, rod, shell, stand, turned } from './parts.ts';

const front = stand('counter', -0.75);

/** What lies on a tray of a bakery or a sweets shop. */
export type TrayGoods = 'simit' | 'bread' | 'pogaca' | 'baklava' | 'cake' | 'borek' | 'kadayif' | 'cookies' | 'macaron';

/** Metal tray, w x d, with one sort of baked goods; stands on y = 0. */
export function bakeryTray(b: B, o: { w?: number; d?: number; goods?: TrayGoods; tint?: string; seed?: number } = {}): void {
  const { w = 0.4, d = 0.55, goods = 'pogaca', tint = '#9aa0a3', seed = 0 } = o, roll = dice(seed);
  if (plain(b, ['food', '#c4813d', w, 0.05, d])) return;
  b.mat('metal-painted', tint).box(w, 0.006, d).box(w, 0.018, 0.006, { z: d / 2 - 0.003 }).box(w, 0.018, 0.006, { z: 0.003 - d / 2 }).box(0.006, 0.018, d, { x: w / 2 - 0.003 }).box(0.006, 0.018, d, { x: 0.003 - w / 2 });
  const grid = (sx: number, sz: number, fn: (x: number, z: number, i: number) => void): void => {
    const nx = Math.max(1, Math.floor((w - 0.02) / sx)), nz = Math.max(1, Math.floor((d - 0.02) / sz));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) fn(-((nx - 1) / 2) * sx + i * sx, -((nz - 1) / 2) * sz + j * sz, j * nx + i);
  };
  if (goods === 'simit') grid(0.13, 0.115, (x, z) => { simit(b, x, 0.012, z); if (roll() > 0.4) simit(b, x + 0.01, 0.038, z + 0.01, '#b5733a'); });
  else if (goods === 'bread') grid(0.34, 0.115, (x, z) => loaf(b, Math.min(0.32, w - 0.04), x, 0.01, z, (roll() - 0.5) * 0.08, pick(['#c4813d', '#b87434', '#cf9148'], roll() * 9)));
  else if (goods === 'pogaca') grid(0.095, 0.095, (x, z, i) => { b.mat('food', pick(['#c98a45', '#d69a52', '#b87a38'], i)).sphere(0.043, { x, y: 0, z, segments: 7, squash: 0.62 }); });
  else if (goods === 'baklava') {
    b.mat('food', '#c8892f').box(w - 0.02, 0.028, d - 0.02, { y: 0.006 }).tint('#6f4a1c');
    for (let x = -w / 2 + 0.06; x < w / 2 - 0.02; x += 0.05) b.box(0.003, 0.0005, d - 0.02, { x, y: 0.034 });
    for (let z = -d / 2 + 0.06; z < d / 2 - 0.02; z += 0.05) b.box(w - 0.02, 0.0005, 0.003, { y: 0.034, z });
    b.tint('#6f8f35');
    for (let x = -w / 2 + 0.035; x < w / 2 - 0.01; x += 0.05) for (let z = -d / 2 + 0.035; z < d / 2 - 0.01; z += 0.05) b.box(0.014, 0.006, 0.014, { x, y: 0.034, z, ry: x * 30, skip: 'b' });
  } else if (goods === 'kadayif') grid(0.08, 0.11, (x, z) => { b.mat('food', '#c47a28').box(0.066, 0.045, 0.095, { x, y: 0.006, z, bevel: 0.012 }).tint('#7f9a3a').box(0.03, 0.006, 0.05, { x, y: 0.051, z }); });
  else if (goods === 'borek') { b.mat('food', '#cf9a4e'); for (const r of [0.05, 0.095, 0.14, 0.185]) if (r < Math.min(w, d) / 2 - 0.01) b.torus(r, 0.024, { y: 0.01, segments: 18 }); b.sphere(0.025, { y: 0.008, segments: 7 }); }
  else if (goods === 'cookies') grid(0.08, 0.08, (x, z, i) => { b.mat('food', pick(['#d8a860', '#6b3f22', '#e4c48a'], Math.floor(x * 9 + 9))).cylinder(0.034, 0.016, { x, y: 0.006, z, top: 0.026, segments: 8 }).tint(i % 2 ? '#b8322a' : '#f3e6cc').sphere(0.009, { x, y: 0.016, z, segments: 5 }); });
  else if (goods === 'macaron') grid(0.072, 0.072, (x, z) => { const t = pick(['#e8a0b0', '#9fc98a', '#f0d070', '#b08fd0', '#8a5a3a'], Math.floor((x + 1) * 18)); b.mat('food', t).cylinder(0.03, 0.013, { x, y: 0.006, z, segments: 8, caps: false }).tint('#f6efe0').cylinder(0.027, 0.006, { x, y: 0.019, z, segments: 8, caps: false }).tint(t).cylinder(0.03, 0.013, { x, y: 0.025, z, top: 0.022, segments: 8 }); });
  else grid(0.19, 0.19, (x, z, i) => { const [body, top] = pick([['#6b3f22', '#4a2a16'], ['#f6efe0', '#d8302a'], ['#e8b7c0', '#f6efe0'], ['#f3e2b8', '#7fae5a']] as const, i + seed); b.mat('food', body).cylinder(0.08, 0.075, { x, y: 0.006, z, segments: 16 }).tint(top).cylinder(0.08, 0.008, { x, y: 0.081, z, segments: 16 }); for (let k = 0; k < 7; k++) b.tint(k % 2 ? body : '#c8203a').sphere(0.013, { x: x + Math.cos(k * 0.898) * 0.058, y: 0.086, z: z + Math.sin(k * 0.898) * 0.058, segments: 6 }); });
}

/** Tall rack on wheels with trays fresh from the oven. */
export function bakeryRack(b: B, o: { seed?: number } = {}): void {
  const { seed = 0 } = o, w = 0.5, d = 0.62, h = 1.75;
  b.collideBox(w, h, d);
  if (plain(b, ['food', '#b87a3a', w, h, d])) return;
  b.mat('metal-painted', '#b2b7ba');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.025, h - 0.08, 0.025, { x: x * (w / 2 - 0.0125), y: 0.08, z: z * (d / 2 - 0.0125) }).mat('rubber').cylinder(0.035, 0.03, { x: x * (w / 2 - 0.0125), y: 0.03, z: z * (d / 2 - 0.0125), segments: 8 }).box(0.02, 0.06, 0.05, { x: x * (w / 2 - 0.0125), z: z * (d / 2 - 0.0125), bevel: 0.006 }).mat('metal-painted', '#b2b7ba');
  b.box(w, 0.025, d, { y: h - 0.025 }).box(w - 0.02, 0.02, d - 0.02, { y: 0.1 });
  const all: readonly TrayGoods[] = ['simit', 'pogaca', 'bread', 'cookies', 'simit', 'pogaca'];
  for (let i = 0; i < 6; i++) {
    const y = 0.2 + i * 0.25;
    for (const s of [-1, 1]) b.mat('metal-painted', '#b2b7ba').box(0.02, 0.012, d - 0.04, { x: s * (w / 2 - 0.02), y: y - 0.012 });
    b.at(0, y, 0, (c) => bakeryTray(c, { w: w - 0.04, d: d - 0.05, goods: all[(i + seed) % 6]!, seed: i }));
  }
}

/** Slanted wooden bread shelves for the wall, loaves standing in rows. */
export function breadShelf(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 1.6, seed = 0 } = o, h = 2, d = 0.5, roll = dice(seed);
  b.collideBox(w, h, d);
  if (plain(b, ['wood-light', '#a9763f', w, h, d])) return;
  b.mat('wood-light', '#a9763f').box(w, 0.5, d).at(0, 0.5, 0, (c) => shell(c, w, h - 0.5, d, 0.03)).box(w + 0.06, 0.06, d + 0.04, { y: h, bevel: 0.015 });
  fronts(b, w - 0.02, 0.46, 3, { mat: 'wood-light', tint: '#a9763f', y: 0.02, z: -d / 2 - 0.02, handle: 'knob' });
  for (let r = 0; r < 3; r++) b.at({ y: 0.6 + r * 0.45, z: -0.02, rx: -0.3 }, (c) => {
    c.mat('wood-light', '#c49a68').box(w - 0.08, 0.018, d - 0.08).box(w - 0.08, 0.05, 0.015, { z: -d / 2 + 0.05 });
    const n = Math.floor((w - 0.12) / (r === 1 ? 0.2 : 0.118));
    for (let i = 0; i < n; i++) {
      const x = -((n - 1) / 2) * (r === 1 ? 0.2 : 0.118) + i * (r === 1 ? 0.2 : 0.118);
      if (r === 1) c.mat('food', pick(['#a8672c', '#8f5626', '#b87434'], i)).sphere(0.095, { x, y: 0.005, z: -0.02, segments: 10, squash: 0.55 }).tint('#f0dcb8').box(0.09, 0.003, 0.008, { x, y: 0.107, z: -0.02, ry: 0.7 }).box(0.09, 0.003, 0.008, { x, y: 0.107, z: -0.02, ry: -0.8 });
      else { loaf(c, 0.33, x, 0.015, 0, Math.PI / 2 + (roll() - 0.5) * 0.1); if (roll() > 0.35) loaf(c, 0.33, x + 0.05, 0.095, 0.01, Math.PI / 2 + (roll() - 0.5) * 0.12, '#bd7836'); }
    }
  });
}

/** Curved glass counter with two rows of trays, lamp inside; the seller stands at +Z. */
export function pastryCounter(b: B, o: { w?: number; color?: string; goods?: readonly TrayGoods[]; seed?: number } = {}): void {
  const { w = 1.6, color = '#5c3d28', goods = ['cake', 'macaron', 'baklava', 'cookies'], seed = 0 } = o, d = 0.85, h = 1.28, f = -d / 2;
  b.collideBox(w, h, d);
  b.light([0, 1.05, -0.25], { color: '#ffe6bc', intensity: 1.3, range: 2.2, when: 'always' });
  if (plain(b, ['wood-dark', color, w, 0.55, d], ['glass', undefined, w, 0.7, d - 0.1, 0, 0.55])) return;
  b.mat('black').box(w - 0.04, 0.08, d - 0.08).mat('wood-dark', color).box(w, 0.42, d, { y: 0.08, bevel: 0.005 }).mat('brass').box(w + 0.004, 0.012, d + 0.004, { y: 0.44 });
  b.mat('marble', '#f1ece0').box(w - 0.02, 0.03, d - 0.02, { y: 0.5 }).box(w, 0.035, 0.34, { y: h - 0.035, z: d / 2 - 0.17, bevel: 0.006 }).mat('wood-dark', color).box(w - 0.04, h - 0.56, 0.02, { y: 0.52, z: d / 2 - 0.03 });
  const nt = Math.max(2, Math.round(w / 0.42)), tw = (w - 0.1) / nt;
  for (let i = 0; i < nt; i++) {
    b.at(-w / 2 + 0.05 + (i + 0.5) * tw, 0.535, -0.05, (c) => bakeryTray(c, { w: tw - 0.02, d: d - 0.24, goods: goods[(i + seed) % goods.length]!, seed: i + seed, tint: '#d9c48a' }));
    b.at(-w / 2 + 0.05 + (i + 0.5) * tw, 0.86, 0.09, (c) => bakeryTray(c, { w: tw - 0.02, d: 0.38, goods: goods[(i + seed + 2) % goods.length]!, seed: i + 9, tint: '#d9c48a' }));
  }
  b.mat('glass', '#d5e6ea').box(w - 0.02, 0.008, d / 2 + 0.06, { y: 0.851, z: 0.13 });
  b.mat('led-white', '#ffe9c4').box(w - 0.1, 0.015, 0.03, { y: h - 0.052, z: 0.12 });
  // Front pane: upright below, bent back to the top.
  const arc = [[0.53, f + 0.02], [0.92, f + 0.02], [1.08, f + 0.05], [1.19, f + 0.13], [h - 0.02, f + 0.27], [h - 0.012, 0.09]] as const;
  b.mat('glass', '#d5e6ea').mesh(arc.flatMap(([y, z]) => [-w / 2 + 0.01, y, z, w / 2 - 0.01, y, z]), Array.from({ length: arc.length - 1 }, (_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]).flat(), { smooth: true });
  b.mat('brass');
  for (const s of [-1, 1]) rod(b, arc.map(([y, z]) => [s * (w / 2 - 0.008), y, z] as const), 0.009, 5);
}

/** Butcher's chilled counter with cuts of meat, parsley and price flags. */
export function butcherCounter(b: B, o: { w?: number } = {}): void {
  const { w = 1.8 } = o, d = 0.95, h = 1.22, f = -d / 2;
  b.collideBox(w, h, d);
  b.light([0, 1.05, -0.2], { color: '#ffe4dc', intensity: 1.3, range: 2.2, when: 'always' });
  if (plain(b, ['white', '#e9ecec', w, 0.8, d], ['glass', undefined, w, 0.42, d - 0.2, 0, 0.8])) return;
  b.mat('black').box(w - 0.04, 0.08, d - 0.08).mat('tile-white').box(w, 0.66, d, { y: 0.08, bevel: 0.004 }).mat('metal-painted', '#b8322a').box(w + 0.004, 0.05, d + 0.004, { y: 0.7 });
  b.mat('metal-painted', '#b2b7ba').at({ y: 0.78, z: -0.06, rx: 0.12 }, (c) => c.box(w - 0.04, 0.02, d - 0.26)).box(w, 0.03, 0.26, { y: h - 0.03, z: d / 2 - 0.13 }).box(w - 0.04, h - 0.76, 0.02, { y: 0.75, z: d / 2 - 0.24 });
  const roll = dice(3), n = Math.round(w / 0.3);
  b.at({ y: 0.8, z: -0.06, rx: 0.12 }, (c) => {
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * (w / n), kind = i % 5;
      c.mat('white', '#f4f6f6').box(w / n - 0.02, 0.012, d - 0.32, { x, y: 0.002, bevel: 0.004 });
      if (kind === 0) heap(c, w / n - 0.06, d - 0.4, 0.028, ['#b8372e', '#a52c26', '#c4524a'], i, { rise: 0.06, x, y: 0.014 });
      else if (kind === 1) for (let k = 0; k < 6; k++) c.at({ x: x + (k % 2) * 0.1 - 0.05, y: 0.016 + (k % 3) * 0.004, z: -0.2 + k * 0.08, ry: 0.3, rx: -0.25 }, () => c.mat('food', '#b03a30').box(0.1, 0.022, 0.085, { bevel: 0.009 }).tint('#f0e0d0').box(0.03, 0.024, 0.02, { x: 0.03, z: 0.036, bevel: 0.006 }));
      else if (kind === 2) for (let k = 0; k < 16; k++) c.mat('food', pick(['#8a3a2a', '#9a4632'], k)).at({ x: x - 0.075 + (k % 2) * 0.15, y: 0.03 + Math.floor(k / 8) * 0.024, z: -0.24 + (k % 8) * 0.062, rz: Math.PI / 2 }, () => c.cylinder(0.014, 0.13, { y: -0.065, segments: 6 }));
      else if (kind === 3) for (let k = 0; k < 4; k++) c.mat('food', '#e8c9a8').sphere(0.07, { x: x + (k % 2) * 0.1 - 0.05, y: 0.012, z: -0.18 + k * 0.11, segments: 8, squash: 0.8 }).sphere(0.03, { x: x + (k % 2) * 0.1, y: 0.03, z: -0.23 + k * 0.11, segments: 6 });
      else for (let k = 0; k < 5; k++) c.mat('food', '#a8443a').box(0.2, 0.05, 0.075, { x, y: 0.014, z: -0.2 + k * 0.095, bevel: 0.02 }).tint('#f0e0d0').box(0.19, 0.01, 0.03, { x, y: 0.06, z: -0.19 + k * 0.095, bevel: 0.004 });
      c.mat('white', '#f4d03a').box(0.07, 0.045, 0.002, { x: x + 0.03, y: 0.075, z: -d / 2 + 0.2 }).mat('metal-painted', '#b2b7ba').box(0.003, 0.065, 0.003, { x: x + 0.03, y: 0.012, z: -d / 2 + 0.203 });
      c.mat('plastic', '#3f7a35').sphere(0.022, { x: x + w / n / 2, y: 0.005, z: -0.28 + roll() * 0.1, segments: 5 }).sphere(0.022, { x: x + w / n / 2, y: 0.005, z: roll() * 0.2, segments: 5 });
    }
  });
  b.mat('glass', '#d5e6ea').at({ y: 0.76, z: f + 0.015, rx: 0.3 }, (c) => c.box(w - 0.01, 0.48, 0.006)).box(w - 0.01, 0.006, 0.42, { y: h - 0.02, z: f + 0.36 });
  b.mat('led-white', '#ffd8d0').box(w - 0.1, 0.016, 0.03, { y: h - 0.05, z: 0.14 });
}

/** Rail with hooks, hanging lamb sides, sausages and garlic; back at z = 0, lower end about 1 m above the floor. */
export function butcherRail(b: B, o: { w?: number } = {}): void {
  const { w = 1.6 } = o;
  if (plain(b, ['food', '#b8584a', w, 0.8, 0.2, 0, 1.1, -0.15])) return;
  b.mat('metal-painted', '#b2b7ba').box(w, 0.03, 0.03, { y: 2, z: -0.18 });
  for (const s of [-1, 1]) b.box(0.03, 0.03, 0.2, { x: s * (w / 2 - 0.06), y: 2, z: -0.09 });
  for (let i = 0; i < 5; i++) {
    const x = -w / 2 + 0.2 + (i * (w - 0.4)) / 4;
    b.mat('metal-painted', '#b2b7ba').box(0.006, 0.09, 0.006, { x, y: 1.93, z: -0.18 });
    if (i % 2 === 0) {
      // Side of lamb: leg above, ribs below.
      b.at({ x, y: 1.95, z: -0.18, ry: i * 0.4 }, (c) => { c.mat('food', '#b8483c'); c.lathe([[0.03, -0.95], [0.1, -0.85], [0.115, -0.6], [0.075, -0.42], [0.1, -0.28], [0.06, -0.1], [0.018, 0]], { segments: 10 }); c.tint('#efdccb'); for (let k = 0; k < 6; k++) c.at({ y: -0.58 - k * 0.05, z: -0.055, rx: 0.1 }, () => c.box(0.15, 0.016, 0.12, { bevel: 0.006 })); });
    } else for (let k = 0; k < 7; k++) { const len = 0.26 + ((k * 5) % 4) * 0.04; b.mat('food', pick(['#7a2a20', '#8f3a26', '#a8503a'], k)).at({ x: x - 0.09 + k * 0.03, y: 1.945 - len, z: -0.18 - (k % 2) * 0.022, rz: (k - 3) * 0.025 }, (c) => c.cylinder(0.014, len, { segments: 7, caps: false }).sphere(0.0145, { y: -0.012, segments: 6 })); }
  }
}

/** Chopping block of a butcher with cleaver. */
export function choppingBlock(b: B): void {
  b.collideCylinder(0.32, 0.82);
  if (plain(b, ['wood-light', undefined, 0.6, 0.82, 0.6])) return;
  b.mat('wood-dark');
  for (let i = 0; i < 3; i++) { const a = i * 2.094; b.at({ x: Math.cos(a) * 0.2, z: Math.sin(a) * 0.2 }, (c) => c.cylinder(0.04, 0.56, { segments: 8 })); }
  b.mat('wood-light', '#c9a272').cylinder(0.32, 0.27, { y: 0.55, segments: 20 }).mat('iron-black').cylinder(0.325, 0.03, { y: 0.6, segments: 20, caps: false }).cylinder(0.325, 0.03, { y: 0.74, segments: 20, caps: false });
  b.at({ x: 0.06, y: 0.8, z: -0.05, rx: -Math.PI / 2 + 0.6, ry: 0.4 }, (c) => c.mat('metal-painted', '#b2b7ba').box(0.2, 0.004, 0.09, { z: 0.02 })).mat('metal-painted', '#b2b7ba').at({ x: 0.05, y: 0.805, z: 0, rz: 0.4, ry: 0.5 }, (c) => c.box(0.2, 0.09, 0.005).mat('wood-dark').box(0.13, 0.025, 0.02, { x: -0.16, y: 0.06, bevel: 0.006 }));
}

/** Greengrocer's stepped stand with crates of fruit and vegetables in full colours. */
export function greengrocerStand(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 2, seed = 0 } = o, d = 1.2, n = Math.round(w / 0.5), cw = w / n;
  b.collideBox(w, 0.5, d).collideBox(w, 0.45, 0.6, { y: 0.5, z: 0.3 });
  const SORTS = [['#c8302a', '#d8452f'], ['#e8862a', '#f09a3a'], ['#5f8f35', '#74a344'], ['#f0c830', '#e8b828'], ['#5a2a5a', '#6a3468'], ['#d85a30', '#c84a2a'], ['#8fb050', '#a0bf60'], ['#c8a25a', '#b8904a'], ['#7a1f3a', '#8a2a44'], ['#3f7a35', '#4a8a3c'], ['#f2e8c8', '#e8dcb4'], ['#e0a030', '#d89028']] as const;
  if (plain(b, ['wood-light', undefined, w, 0.8, d], ['food', '#d8452f', w - 0.1, 0.06, 0.35, 0, 0.8, 0.35])) return;
  for (let r = 0; r < 3; r++) {
    const y = 0.38 + r * 0.24, z = -d / 2 + 0.2 + r * 0.4;
    b.mat('wood-dark', '#6a5038').box(w - 0.04, 0.03, 0.4, { y: y - 0.03, z });
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * cw, k = (r * n + i + seed) % SORTS.length, size = [0.034, 0.04, 0.026, 0.038, 0.034, 0.03][k % 6]!;
      b.at({ x, y, z, rx: -0.14 }, (c) => {
        c.mat('wood-light', '#c9a272');
        for (const s of [-1, 1]) c.box(cw - 0.03, 0.05, 0.01, { y: 0.06, z: s * 0.185 }).box(cw - 0.03, 0.045, 0.01, { z: s * 0.185 }).box(0.01, 0.11, 0.36, { x: s * (cw / 2 - 0.02) });
        c.box(cw - 0.03, 0.008, 0.36);
        c.mat('paper', pick(['#6a4a8a', '#2f6fb0', '#3f8a4a'], i + r)).box(cw - 0.05, 0.004, 0.35, { y: 0.05 });
        heap(c, cw - 0.06, 0.34, size, SORTS[k]!, k + r, { y: 0.07, rise: 0.09, squash: k % 4 === 2 ? 0.8 : 1 });
        c.mat('white').box(0.13, 0.085, 0.004, { y: 0.14, z: 0.17 }).mat('plastic', '#d8302a');
        panel(c, 0.09, 0.035, 0, 0.16, 0.1675);
      });
    }
  }
  b.mat('wood-dark', '#6a5038');
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) b.box(0.04, 0.35 + r * 0.24, 0.04, { x: s * (w / 2 - 0.05), z: -d / 2 + 0.2 + r * 0.4 });
}

const SPICES = ['#a3240f', '#d8961c', '#5a3a1c', '#7f8a35', '#c4581c', '#e0c060', '#8a2a1a', '#3a2a20', '#b88a4a', '#d8b890', '#6a7a3a', '#9a4a6a'] as const;

/** Spice bazaar counter: wooden bins with coloured pyramids, scoops and price flags, sacks before it. */
export function spiceStand(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 2, seed = 0 } = o, d = 0.95, n = Math.round(w / 0.33), cw = w / n;
  b.collideBox(w, 0.78, d);
  if (plain(b, ['wood-dark', undefined, w, 0.76, d], ['sand', '#d8961c', w - 0.1, 0.12, 0.6, 0, 0.76])) return;
  b.mat('wood-dark').box(w, 0.6, d - 0.04, { y: 0.02 }).box(w + 0.04, 0.05, d, { y: 0.6, bevel: 0.01 });
  for (let i = 0; i < n; i++) b.box(cw - 0.05, 0.46, 0.014, { x: -w / 2 + (i + 0.5) * cw, y: 0.08, z: -d / 2 + 0.015, bevel: 0.006 });
  for (let r = 0; r < 2; r++) b.at({ y: 0.65 + r * 0.12, z: -0.22 + r * 0.42 }, (c) => {
    c.mat('wood-dark').box(w, 0.1 + r * 0.02, 0.4);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * cw, k = (i + r * 5 + seed) % SPICES.length, y = 0.1 + r * 0.02;
      c.mat('brass').cylinder(cw * 0.45, 0.05, { x, y, segments: 14, caps: false }).mat('sand', SPICES[k]).cylinder(cw * 0.445, 0.006, { x, y: y + 0.036, segments: 14 });
      spiceCone(c, cw * 0.42, 0.13 + (k % 3) * 0.03, SPICES[k]!, x, y + 0.04);
      c.mat('metal-painted', '#b2b7ba').at({ x: x + cw * 0.22, y: y + 0.1, z: -0.05, rz: -0.9 }, () => c.box(0.1, 0.005, 0.045).mat('wood-dark').box(0.07, 0.014, 0.014, { x: 0.08 }));
      c.mat('white', '#f4ecd0').box(0.09, 0.06, 0.003, { x: x - cw * 0.05, y: y + 0.17 + (k % 3) * 0.03, z: 0.02 }).mat('wood-light').box(0.004, 0.12, 0.004, { x: x - cw * 0.05, y: y + 0.08, z: 0.024 }).mat('plastic', '#7a2a1c');
      panel(c, 0.06, 0.012, x - cw * 0.05, y + 0.2 + (k % 3) * 0.03, 0.0175);
    }
  });
}

/** Open jute sack, filled to the brim. */
export function openSack(b: B, o: { tint?: string; r?: number; h?: number } = {}): void {
  const { tint = '#c49a3a', r = 0.21, h = 0.46 } = o;
  b.collideCylinder(r, h);
  if (plain(b, ['fabric', '#b8a27a', r * 1.8, h, r * 1.8])) return;
  b.mat('fabric', '#b8a27a');
  turned(b, [[r * 0.82, 0], [r * 1.02, h * 0.25], [r * 0.95, h * 0.75], [r, h * 0.9]], 0, 0, 0, 14);
  b.torus(r * 0.98, 0.028, { y: h * 0.87, segments: 14 }).mat('sand', tint).cylinder(r * 0.94, 0.004, { y: h * 0.93, segments: 14 }).cone(r * 0.88, 0.07, { y: h * 0.93, segments: 14, caps: false });
}

/** Three sacks with dried chick peas, bulgur and dried mint. */
export function sackTrio(b: B): void {
  ([[-0.3, 0.12, '#d8b06a'], [0.24, 0.14, '#b8803a'], [0, -0.24, '#5f7a3a']] as const).forEach(([x, z, tint], i) => b.at({ x, z, ry: i, s: 0.9 + i * 0.05 }, (c) => openSack(c, { tint })));
}

/** Tower of Turkish delight, dried fruit and nuts on brass plates; sweets of the Spice Bazaar. */
export function delightTower(b: B): void {
  if (plain(b, ['food', '#e8a0b0', 0.6, 0.6, 0.6])) return;
  b.mat('brass').cylinder(0.02, 0.62, { segments: 8 });
  const tones = [['#e8a0b0', '#d87a90'], ['#9fc060', '#80a848'], ['#f0d080', '#e8b850'], ['#d86a4a', '#e8d8d0']] as const;
  for (let t = 0; t < 4; t++) {
    const r = 0.3 - t * 0.06, y = 0.02 + t * 0.15;
    b.mat('brass').cylinder(r * 0.5, 0.012, { y: y - 0.012, top: r, segments: 20 });
    const rings = t === 3 ? [0.4, 0.8] : [0.55, 0.84];
    for (const [q, k] of rings.entries()) { const m = Math.round((r * k * 6.28) / 0.042); b.ring(m, r * k, (c, i) => c.mat('food', tones[t]![(i + q) % 2]).box(0.034, 0.03, 0.034, { y: y + (1 - q) * 0.02, ry: i * 0.4, skip: 'b' })); }
    b.ring(Math.round((r * 6.28) / 0.05), r * 0.66, (c, i) => c.mat('food', tones[t]![i % 2]).box(0.032, 0.028, 0.032, { y: y + 0.045, ry: i, skip: 'b' }));
  }
}

/** Sweets counter: lokum in boxes, baklava, rock candy jars; the seller stands at +Z. */
export function sweetsCounter(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 1.8, color = '#6a2a22' } = o;
  pastryCounter(b, { w, color, goods: ['baklava', 'kadayif', 'macaron', 'borek'] });
  if (!b.detail) return;
  for (let i = 0; i < 5; i++) {
    const x = -w / 2 + 0.2 + i * 0.17, t = ['#d8302a', '#f0d080', '#7fae5a', '#e8a0b0', '#8a5ab0'][i]!;
    b.mat('plastic', t).cylinder(0.055, 0.12, { x, y: 1.285, z: 0.28, segments: 10 }).mat('glass', '#e3edef').cylinder(0.062, 0.17, { x, y: 1.28, z: 0.28, segments: 12 }).mat('brass').cylinder(0.064, 0.012, { x, y: 1.45, z: 0.28, segments: 12 }).sphere(0.014, { x, y: 1.458, z: 0.28, segments: 6 });
  }
}

/** Cheese and olives: round cheeses, white cheese in tins, olive tubs behind glass. */
export function deliCounter(b: B, o: { w?: number } = {}): void {
  const { w = 1.6 } = o, d = 0.9;
  b.collideBox(w, 1.2, d);
  if (plain(b, ['white', '#e9ecec', w, 0.8, d], ['glass', undefined, w, 0.4, d - 0.2, 0, 0.8])) return;
  b.mat('black').box(w - 0.04, 0.08, d - 0.06).mat('wood-light', '#b08a5c').box(w, 0.68, d, { y: 0.08, bevel: 0.005 }).mat('metal-painted', '#b2b7ba').box(w + 0.01, 0.02, d + 0.01, { y: 0.76 });
  const n = Math.round(w / 0.26);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n), T = [['#2c2a1c', '#3a3424'], ['#7f8a3a', '#6f7a30'], ['#5a2a30', '#4a2028']][i % 3]!;
    b.mat('metal-painted', '#b2b7ba').box(w / n - 0.02, 0.05, 0.3, { x, y: 0.78, z: -0.26, bevel: 0.006 });
    heap(b, w / n - 0.05, 0.27, 0.014, T, i, { x, y: 0.815, z: -0.26, rise: 0.03 });
    if (i % 2) for (let k = 0; k < 3; k++) b.mat('food', k % 2 ? '#e8c060' : '#d8a040').cylinder(0.1, 0.075, { x, y: 0.78 + k * 0.077, z: 0.08, segments: 16 });
    else for (let k = 0; k < 6; k++) b.mat('food', '#f6f3ea').box(0.085, 0.055, 0.12, { x: x + (k % 2 ? 0.046 : -0.046), y: 0.78 + Math.floor(k / 2) * 0.057, z: 0.08, bevel: 0.006 });
  }
  b.mat('glass', '#d5e6ea').at({ y: 0.78, z: -d / 2 + 0.015, rx: 0.25 }, (c) => c.box(w - 0.01, 0.42, 0.006)).box(w - 0.01, 0.006, 0.5, { y: 1.18, z: -0.09 });
  b.mat('metal-painted', '#b2b7ba').box(w, 0.03, 0.28, { y: 1.17, z: d / 2 - 0.14 });
  for (const s of [-1, 1]) b.box(0.02, 0.4, 0.24, { x: s * (w / 2 - 0.01), y: 0.78, z: d / 2 - 0.14 });
}

/** Nut roaster's bins: heaps of pistachio, hazelnut and chick peas under a lamp, as node `light`. */
export function nutStand(b: B, o: { w?: number } = {}): void {
  const { w = 1.5 } = o, d = 0.8, n = 4, cw = w / n;
  b.collideBox(w, 0.95, d);
  b.light([0, 1.55, -0.1], { color: '#ffd08a', intensity: 2, range: 2.6, when: 'always' });
  if (plain(b, ['wood-dark', '#7a3a26', w, 0.9, d])) return;
  b.mat('wood-dark', '#7a3a26').box(w, 0.72, d, { y: 0.02, bevel: 0.006 }).mat('brass').box(w + 0.01, 0.02, d + 0.01, { y: 0.74 });
  const T = [['#b8a85a', '#a89848', '#8f9a4a'], ['#a8683a', '#8f5228'], ['#e0c088', '#d0ac70'], ['#4a4038', '#e8e0d0'], ['#c88a4a', '#b87838'], ['#e8d8b0', '#d8c498'], ['#7a3a2a', '#8f4a34'], ['#d8a04a', '#f0c060']];
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * cw, z = -0.2 + r * 0.39, y = 0.76 + r * 0.1;
    b.mat('metal-painted', '#b2b7ba').at(0, y, z, (c) => { c.box(cw - 0.02, 0.06, 0.37, { x, bevel: 0.004 }); });
    heap(b, cw - 0.06, 0.33, 0.017, T[r * n + i]!, i + r * 7, { x, y: y + 0.045, z, rise: 0.09 });
  }
  b.mat('brass');
  for (const s of [-1, 1]) b.box(0.025, 0.86, 0.025, { x: s * (w / 2 - 0.02), y: 0.74, z: d / 2 - 0.03 });
  b.box(w, 0.03, 0.03, { y: 1.6, z: d / 2 - 0.03 });
  moving(b, 'light', [0, 1.6, -0.02], (c) => { for (let i = 0; i < 3; i++) c.mat('brass').cylinder(0.09, 0.08, { x: -w / 3 + (i * w) / 3, y: -0.06, z: 0.2, top: 0.025, segments: 12, caps: false }).mat('led-amber', '#ffd080').sphere(0.035, { x: -w / 3 + (i * w) / 3, y: -0.08, z: 0.2, segments: 8 }); });
  b.mat('brass').box(w, 0.012, 0.012, { y: 1.61, z: 0.18 }).box(0.012, 0.012, 0.2, { y: 1.61, z: 0.27 });
}

/** Garlands of dried peppers and aubergines on a pole; y = 0 is the ceiling. */
export function driedGarlands(b: B, o: { w?: number } = {}): void {
  const { w = 1.2 } = o, n = Math.round(w / 0.15);
  if (plain(b, ['food', '#a3240f', w, 0.8, 0.1, 0, -0.9])) return;
  b.mat('wood-dark').box(w, 0.03, 0.03, { y: -0.05 });
  for (const s of [-1, 1]) b.box(0.01, 0.06, 0.01, { x: s * w * 0.4, y: -0.05 });
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n), len = 0.6 + (i % 3) * 0.12, m = Math.round(len / 0.05), aub = i % 3 === 1;
    b.mat('fabric', '#d8c8a0').box(0.004, len, 0.004, { x, y: -0.05 - len });
    for (let k = 0; k < m; k++) b.mat('food', aub ? pick(['#4a2a3a', '#5a3444'], k) : pick(['#a3240f', '#b8321a', '#8a1a0c'], k)).at({ x, y: -0.09 - k * 0.05, ry: k * 2.1, rx: 1.9 }, (c) => (aub ? c.cylinder(0.02, 0.05, { top: 0.026, segments: 6 }) : c.cone(0.016, 0.075, { segments: 5 })));
  }
}

export const FOODSHOP: PropSet = {
  'bakery-tray': { about: 'tray 0.4 x 0.55 m, the seed chooses simit, bread, poğaça, baklava, cakes, börek...', build: (b, { seed }) => bakeryTray(b, { seed, goods: pick(['simit', 'pogaca', 'baklava', 'borek', 'cookies', 'cake', 'kadayif', 'bread', 'macaron'] as const, seed) }), tags: ['shop', 'bakery', 'small', 'food'] },
  'bakery-rack': { about: 'rack on wheels with six trays of simit, bread and pastry, 1.75 m', build: (b, { seed }) => bakeryRack(b, { seed }), spots: [stand('shelf', -0.7, 'pickup')], breaksAt: 3, mass: 60, tags: ['shop', 'bakery', 'food'] },
  'bread-shelf': { about: 'wooden wall shelf 1.6 x 2 m with loaves', build: (b, { seed }) => breadShelf(b, { seed }), spots: [stand('shelf', -0.7, 'pickup')], tags: ['shop', 'bakery', 'food'] },
  'pastry-counter': { about: 'curved glass counter 1.6 m with cakes and pastry, lit; the seller stands at +Z', build: (b, { seed }) => pastryCounter(b, { seed }), spots: [front, behind(0.75)], tags: ['shop', 'bakery', 'counter', 'light', 'food'] },
  'simit-counter': { about: 'glass counter 1.4 m with simit, poğaça and börek', build: (b, { seed }) => pastryCounter(b, { seed, w: 1.4, color: '#a5522a', goods: ['simit', 'pogaca', 'borek', 'cookies'] }), spots: [front, behind(0.75)], tags: ['shop', 'bakery', 'counter', 'light', 'food'] },
  'butcher-counter': { about: 'chilled counter 1.8 m with meat behind glass', build: (b) => butcherCounter(b), spots: [front, behind(0.8)], tags: ['shop', 'butcher', 'counter', 'light', 'food'] },
  'butcher-rail': { about: 'rail with hanging lamb and sausages, rail at 2 m, back at z = 0', build: (b) => butcherRail(b), tags: ['shop', 'butcher', 'wall', 'food'] },
  'chopping-block': { about: 'round chopping block with cleaver', build: (b) => choppingBlock(b), spots: [stand('counter', -0.6, 'cook')], tags: ['shop', 'butcher'] },
  'greengrocer-stand': { about: 'stepped stand 2 m with twelve crates of fruit and vegetables', build: (b, { seed }) => greengrocerStand(b, { seed }), spots: [stand('shelf', -0.85, 'pickup')], tags: ['shop', 'greengrocer', 'food'] },
  'spice-stand': { about: 'bazaar counter 2 m with twelve pyramids of spice', build: (b, { seed }) => spiceStand(b, { seed }), spots: [front, behind(0.75)], tags: ['shop', 'bazaar', 'counter', 'food'] },
  'open-sack': { about: 'open jute sack 0.46 m, the seed chooses the content', build: (b, { seed }) => openSack(b, { tint: pick(['#d8b06a', '#b8803a', '#5f7a3a', '#a3240f', '#e8dcb8'], seed) }), tags: ['shop', 'bazaar', 'food'] },
  'sack-trio': { about: 'three open sacks together', build: (b) => sackTrio(b), tags: ['shop', 'bazaar', 'food'] },
  'delight-tower': { about: 'tower of Turkish delight on four brass plates, 0.62 m, for a counter', build: (b) => delightTower(b), tags: ['shop', 'bazaar', 'sweets', 'food'] },
  'sweets-counter': { about: 'glass counter 1.8 m with baklava, kadayıf and jars of sweets', build: (b) => sweetsCounter(b), spots: [front, behind(0.75)], tags: ['shop', 'sweets', 'counter', 'light', 'food'] },
  'deli-counter': { about: 'glass counter 1.6 m with olives and cheese', build: (b) => deliCounter(b), spots: [front, behind(0.75)], tags: ['shop', 'grocery', 'counter', 'food'] },
  'nut-stand': { about: 'bins 1.5 m with eight sorts of nuts under warm lamps, node light', build: (b) => nutStand(b), spots: [front, behind(0.7)], tags: ['shop', 'bazaar', 'counter', 'light', 'food'] },
  'dried-garlands': { about: 'garlands of dried peppers and aubergines 1.2 m, y = 0 is the ceiling', build: (b) => driedGarlands(b), tags: ['shop', 'bazaar', 'ceiling', 'food'] },
};
