import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { donerSpit } from './carts.ts';
import { FOOD, adana, lahmacun, loaf, pepper, shish, simitRing } from './food.ts';
import { shade } from './produce.ts';
import { CLEAR, DRY, GLAZE, SATIN, ball, far, flakes, glassCase, pick, posts } from './shapes.ts';

/** Shop counter with a stone top: `wood`, `tile` or `steel` front; 1 m high, customers at -Z. */
export function shopCounter(b: ModelBuilderApi, o: { w?: number; d?: number; h?: number; front?: 'wood' | 'tile' | 'steel'; color?: string } = {}): void {
  const { w = 1.8, d = 0.6, h = 1, front = 'wood', color } = o;
  b.collideBox(w, h, d);
  b.mat(({ wood: 'wood-dark', tile: 'tile-white', steel: 'steel' } as const)[front], color).box(w, h - 0.04, d, { y: 0, skip: 'b' });
  if (b.lod === 2) return;
  b.mat('marble').box(w + 0.05, 0.04, d + 0.06, { y: h - 0.04, bevel: 0.008 });
  b.mat('iron-black').box(w + 0.004, 0.09, d + 0.004, { skip: 'bt' });
  if (b.detail && front === 'wood') { const n = Math.round(w / 0.45); b.mat('wood-dark', shade(color ?? '#5c3d28', 1.25)); for (let i = 0; i < n; i++) b.box(w / n - 0.09, h - 0.3, 0.018, { x: (i - (n - 1) / 2) * (w / n), y: 0.16, z: -d / 2 - 0.006, bevel: 0.008 }); }
}

/** Lit glass counter; `fill` draws on each shelf (`shelf` 0 = lowest, width and depth given). */
export function glassCounter(b: ModelBuilderApi, o: { w?: number; d?: number; h?: number; shelves?: number; color?: string } = {}, fill?: (shelf: number, w: number, d: number) => void): void {
  const { w = 1.6, d = 0.7, h = 1.25, shelves = 2, color = '#e9e6de' } = o, base = 0.45;
  b.collideBox(w, h, d);
  if (b.lod === 2) { b.mat(SATIN, color).box(w, h, d, { skip: 'b' }); return; }
  b.mat('metal-painted', color).box(w, base, d, { skip: 'b' }); b.mat('iron-black').box(w + 0.003, 0.08, d + 0.003, { skip: 'bt' });
  b.at(0, base, 0, () => {
    const H = h - base;
    glassCase(b, w, H, d, { open: 'back', frame: 'brass' });
    b.mat('led-white', '#ffe9c4').box(w - 0.08, 0.018, 0.03, { y: H - 0.04, z: -d / 2 + 0.04 });
    for (let i = 0; i < shelves; i++) { const y = (i * (H - 0.08)) / shelves; b.mat(i ? 'glass' : 'marble', i ? CLEAR : undefined).box(w - 0.04, 0.01, d - 0.06 - i * 0.12, { y, z: i * 0.05 }); b.at({ y: y + 0.01, z: i * 0.05 }, () => fill?.(i, w - 0.1, d - 0.12 - i * 0.12)); }
  });
  b.light([0, h - 0.12, -0.05], { color: '#ffe2b0', intensity: 16, range: 3.5, when: 'night' });
}

/** Tray of baklava, 40 x 30 cm; `kind` 0 diamonds, 1 rolls, 2 walnut squares, 3 dark. */
export function baklavaTray(b: ModelBuilderApi, kind = 0, w = 0.4, d = 0.3): void {
  b.mat('steel').box(w, 0.012, d); for (const z of [-1, 1]) b.box(w, 0.03, 0.006, { z: (z * d) / 2 }); for (const x of [-1, 1]) b.box(0.006, 0.03, d, { x: (x * w) / 2 });
  const [side, top] = pick([['#b8741c', '#dd9c34'], ['#7f9a2c', '#9ab83c'], ['#a35a16', '#c98022'], ['#5a2f14', '#7a451e']] as const, kind);
  b.mat(GLAZE, side).box(w - 0.02, 0.026, d - 0.02, { y: 0.01, skip: 'b' });
  if (!b.detail) return;
  const cols = Math.round(w / 0.05), rows = Math.round(d / 0.05);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const s = 0.0225; b.mat(GLAZE, shade(top, 0.88 + ((r * 3 + c * 5) % 5) * 0.06)); b.box(s * 1.9, 0.008, s * 1.9, { x: (c - (cols - 1) / 2) * ((w - 0.03) / cols), y: 0.036, z: (r - (rows - 1) / 2) * ((d - 0.03) / rows), taper: 0.8, skip: 'b', ry: 0 }); }
  b.mat(DRY, kind === 3 ? '#f0e2c0' : '#6f9a1e'); flakes(b, cols * rows * 2, 0.013, (i) => { const c = i % cols, r = Math.floor(i / cols) % rows; return [(c - (cols - 1) / 2) * ((w - 0.03) / cols) + b.random(-0.006, 0.006), 0.0452, (r - (rows - 1) / 2) * ((d - 0.03) / rows) + b.random(-0.006, 0.006)]; }, { slim: 0.8, tilt: 0.3 });
}

/** Pastry shop counter: baklava below, cakes and lokum above. */
export function pastryCounter(b: ModelBuilderApi, o: { w?: number } = {}): void {
  const { w = 1.8 } = o;
  glassCounter(b, { w, color: '#7a1f2c' }, (shelf, sw, sd) => {
    const n = Math.floor(sw / 0.42);
    for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * (sw / n) }, () => (shelf === 0 ? baklavaTray(b, i) : i % 2 ? cake(b, i) : lokumPyramid(b, i, sd)));
  });
}
/** Whole cream cake, 20 cm. */
export function cake(b: ModelBuilderApi, i = 0): void {
  const c = pick(['#4a2412', '#fff4e4', '#f3b8c4'], i), top = pick(['#6a381c', '#d8202c', '#c41f3a'], i);
  b.mat('gold').cylinder(0.125, 0.006, { segments: 20 }); b.mat(GLAZE, c).cylinder(0.105, 0.085, { y: 0.006, segments: 20 });
  if (!b.detail) return;
  b.mat(SATIN, '#fffaf0'); b.ring(10, 0.088, () => ball(b, 0.016, { y: 0.098, seg: 6, rings: 3, open: 0.4 })); b.mat(GLAZE, top); b.ring(5, 0.045, () => ball(b, 0.015, { y: 0.1, seg: 7, rings: 3, open: 0.3 }));
}
/** Turkish delight piled in a pyramid with sugar. */
export function lokumPyramid(b: ModelBuilderApi, i = 0, d = 0.3): void {
  const tones = pick([['#e8607a', '#f2a0b0'], ['#e8a83c', '#f4cf7a'], ['#8fb050', '#b8d088']] as const, i), n = b.detail ? 5 : 2;
  b.mat('steel').box(0.32, 0.01, Math.min(d, 0.26));
  for (let l = 0; l < (b.detail ? 3 : 1); l++) for (let r = 0; r < 4 - l; r++) for (let c = 0; c < n - l; c++) { b.mat(DRY, tones[(r + c + l) % 2]!); b.box(0.04, 0.034, 0.04, { x: (c - (n - l - 1) / 2) * 0.05, y: 0.01 + l * 0.035, z: (r - (3 - l) / 2) * 0.05, skip: 'b', ry: ((r * 7 + c * 3) % 5) * 0.06 }); }
}

/** Kebab shop counter: skewers, peppers and tomatoes behind glass, the spit beside it. */
export function kebabCounter(b: ModelBuilderApi): void {
  b.at({ x: -0.35 }, () => glassCounter(b, { w: 1.4, h: 1.15, color: '#d8dadb', shelves: 1 }, (_, w, d) => {
    b.mat('hedge', '#4a8a34').box(w, 0.012, d);
    if (!b.detail) { b.mat(GLAZE, FOOD.meatRed).box(w * 0.8, 0.04, d * 0.7, { y: 0.01 }); return; }
    for (let i = 0; i < 6; i++) b.at({ x: w / 2 - 0.15 - (i % 2) * 0.3, y: 0.014, z: (Math.floor(i / 2) - 1) * 0.12 }, () => { b.mat('steel').box(0.3, 0.003, 0.012, { y: 0.008, x: -0.02 }); if (i % 2) shish(b, 6, { color: '#a84030' }); else adana(b, 0.2); });
    for (let i = 0; i < 5; i++) b.at({ x: -w * 0.16 - i * 0.03, y: 0.014 }, () => pepper(b, 0, -0.12, 0.13));
    b.mat(GLAZE, FOOD.tomato); for (let i = 0; i < 9; i++) ball(b, 0.034, { x: -w * 0.22 - (i % 3) * 0.075, y: 0.04, z: 0.02 + Math.floor(i / 3) * 0.075, squash: 0.85, seg: 8, rings: 4 });
    b.at({ x: -w * 0.38, y: 0.014, z: -0.14 }, () => lahmacun(b, 0.1));
  }));
  b.at({ x: 0.72 }, () => { b.mat('steel').box(0.64, 0.92, 0.66, { skip: 'b' }); b.collideBox(0.64, 1.8, 0.66); b.at(0, 0.92, 0, () => donerSpit(b)); });
}

/** Chest freezer with a sliding glass lid and colourful ice cream below. */
export function iceCreamFreezer(b: ModelBuilderApi, o: { w?: number; color?: string; text?: string } = {}): void {
  const { w = 1.3, color = '#1f7ac0', text = 'DONDURMA' } = o, d = 0.65, h = 0.88;
  b.collideBox(w, h, d);
  if (far(b, w, h, d, '#e8ecee')) return;
  b.mat(SATIN, '#f4f6f6').box(w, h - 0.06, d, { y: 0.03, round: 0.03 }); b.mat(SATIN, color).box(w - 0.06, h * 0.5, 0.006, { y: 0.2, z: -d / 2 - 0.002 });
  b.sign(text, w * 0.72, 0.2, { y: 0.36, z: -d / 2 - 0.009, background: color, color: '#ffffff', font: 'display', glow: 0.3 });
  b.mat('iron-black').box(w - 0.06, 0.12, d - 0.06, { y: h - 0.035, skip: 'bt' });
  b.mat(SATIN, '#dfe8ec').box(w - 0.08, 0.004, d - 0.08, { y: h - 0.03 });
  if (b.detail) for (let i = 0; i < 40; i++) { b.mat(GLAZE, pick(['#e2342c', '#f7c62c', '#8a4a24', '#f2689a', '#2fa85a', '#6a3fa8', '#f28a24'], i * 3)); b.box(0.06, 0.014, 0.13, { x: ((i % 10) - 4.5) * (w - 0.14) / 10, y: h - 0.026, z: (Math.floor(i / 10) - 1.5) * 0.14, ry: b.random(-0.3, 0.3), skip: 'b' }); }
  b.mat('glass', CLEAR).box(w - 0.06, 0.01, d - 0.06, { y: h + 0.075 });
  b.light([0, h + 0.3, -0.3], { color: '#dff0ff', intensity: 10, range: 3, when: 'night' });
}

/** Tall lit refrigerator with a glass door and rows of bottles and cans. */
export function drinksFridge(b: ModelBuilderApi, o: { color?: string; text?: string } = {}): void {
  const { color = '#b8202c', text = 'SOĞUK İÇECEK' } = o, w = 0.65, d = 0.62, h = 1.95;
  b.collideBox(w, h, d);
  if (far(b, w, h, d, color)) return;
  b.mat(SATIN, color);
  for (const x of [-1, 1]) b.box(0.035, h, d, { x: x * (w / 2 - 0.0175) }); b.box(w - 0.07, h, 0.03, { z: d / 2 - 0.015 }).box(w - 0.07, 0.2, d, { skip: 'b' }).box(w - 0.07, 0.26, d, { y: h - 0.26 });
  b.sign(text, w - 0.08, 0.15, { y: h - 0.2, z: -d / 2 - 0.006, background: color, color: '#ffffff', font: 'display', glow: 0.9 });
  b.mat('white').box(w - 0.07, h - 0.48, 0.01, { y: 0.21, z: d / 2 - 0.04 });
  for (const x of [-1, 1]) b.mat('led-white', '#eaf6ff').box(0.015, h - 0.5, 0.02, { x: x * (w / 2 - 0.045), y: 0.21, z: -d / 2 + 0.06 });
  const drinks = ['#d8202c', '#f28a1c', '#f4f6f6', '#3a9a4a', '#5a3018', '#e8d23c', '#7fb8d8'];
  for (let s = 0; s < 5; s++) { const y = 0.22 + s * 0.29; b.mat('steel').box(w - 0.08, 0.008, d - 0.14, { y: y - 0.008 }); for (let i = 0; i < 7; i++) b.at({ x: (i - 3) * 0.078, y, z: -0.16 }, () => { const c = pick(drinks, s * 2 + Math.floor(i / 2)); if (!b.detail) { if (i % 2) b.mat(GLAZE, c).box(0.12, 0.18, 0.1); return; } if (s % 2) b.mat(GLAZE, c).cylinder(0.031, 0.12, { segments: 8 }).mat('steel').cylinder(0.026, 0.004, { y: 0.12, segments: 8 }); else b.mat(GLAZE, c).lathe([[0.03, 0], [0.032, 0.01], [0.032, 0.13], [0.012, 0.19], [0.012, 0.22], [0, 0.22]], { segments: 8, caps: false }).mat(SATIN, '#ffffff').cylinder(0.0325, 0.04, { y: 0.06, segments: 8, caps: false }); }); }
  b.mat('glass', CLEAR).box(w - 0.075, h - 0.48, 0.008, { y: 0.21, z: -d / 2 + 0.006 }); b.mat('chrome').box(0.018, 0.5, 0.022, { x: w / 2 - 0.08, y: 0.85, z: -d / 2 - 0.012 });
  b.light([0, 1.1, -d / 2 - 0.15], { color: '#e4f2ff', intensity: 14, range: 3.5, when: 'night' });
}

/** Bottle crate with 24 soda bottles, 0.42 m. */
export function sodaCrate(b: ModelBuilderApi, o: { color?: string; drink?: string; empty?: boolean } = {}): void {
  const { color = '#c4242c', drink = '#8a4a1c', empty = false } = o, w = 0.42, d = 0.28, h = 0.24;
  if (far(b, w, h, d, color)) return;
  b.mat(SATIN, color); for (const z of [-1, 1]) { b.box(w, 0.13, 0.012, { z: z * (d / 2 - 0.006) }).box(w, 0.045, 0.012, { y: 0.195, z: z * (d / 2 - 0.006) }); } for (const x of [-1, 1]) { b.box(0.012, 0.12, d, { x: x * (w / 2 - 0.006) }).box(0.012, 0.045, d, { y: 0.195, x: x * (w / 2 - 0.006) }); } posts(b, w, d, h, 0.03); b.box(w - 0.02, 0.01, d - 0.02);
  if (empty) return;
  const n = b.detail ? 24 : 0; for (let i = 0; i < n; i++) b.at({ x: ((i % 6) - 2.5) * 0.065, y: 0.01, z: (Math.floor(i / 6) - 1.5) * 0.062 }, () => b.mat(GLAZE, drink).lathe([[0.027, 0.08], [0.027, 0.15], [0.011, 0.205], [0.012, 0.235]], { segments: 6, caps: false }).mat(SATIN, '#e8c23a').cylinder(0.014, 0.008, { y: 0.234, segments: 6 }));
  if (!n) b.mat(SATIN, drink).box(w - 0.05, 0.2, d - 0.05);
}

/** Gas bottle: 12 kg for homes, 2 kg for camping stoves, 45 kg for restaurants. */
export function gasBottle(b: ModelBuilderApi, o: { size?: 2 | 12 | 45; color?: string } = {}): void {
  const { size = 12, color = '#7f8f9a' } = o, [r, h] = ({ 2: [0.1, 0.24], 12: [0.15, 0.5], 45: [0.185, 1.15] } as const)[size];
  b.collideCylinder(r, h);
  if (far(b, 2 * r, h, 2 * r, color)) return;
  b.mat('metal-painted', color).lathe([[r * 0.8, 0], [r * 0.8, 0.04], [r, 0.07], [r, h * 0.78], [r * 0.72, h * 0.93], [r * 0.2, h * 0.98], [0, h * 0.98]], { segments: 18, caps: false });
  if (!b.detail) return;
  b.lathe([[r * 1.005, h * 0.44], [r * 1.02, h * 0.45], [r * 1.005, h * 0.46]], { segments: 18, caps: false });
  b.mat('metal-painted', '#f2f2ee').lathe([[r * 1.004, h * 0.55], [r * 1.004, h * 0.7]], { segments: 18, caps: false });
  b.mat('metal-painted', color).cylinder(r * 0.62, 0.075, { y: h * 0.93, segments: 14, caps: false, start: 0.5, sweep: 5.2 }).cylinder(r * 0.59, 0.075, { y: h * 0.93, segments: 14, caps: false, start: 0.5, sweep: 5.2 });
  b.mat('brass').cylinder(0.014, 0.06, { y: h * 0.97, segments: 7 }).box(0.05, 0.014, 0.014, { y: h * 0.97 + 0.04, z: -0.02 });
}

/** A-frame chalk board with a painted menu. */
export function chalkBoard(b: ModelBuilderApi, o: { lines?: readonly string[]; h?: number } = {}): void {
  const { lines = ['BUGÜN', 'Mercimek 90', 'Köfte 260', 'Sütlaç 95', 'Çay bizden'], h = 1.05 } = o, w = 0.62;
  b.collideBox(w, h, 0.5);
  if (far(b, w, h, 0.3, '#2c3230')) return;
  for (const s of [0, Math.PI]) b.at({ ry: s }, () => b.at({ z: -0.24, rx: 0.2 }, () => {
    b.mat('wood-light', '#8a5a34'); for (const x of [-1, 1]) b.box(0.045, h, 0.025, { x: x * (w / 2 - 0.022) }); b.box(w - 0.09, 0.05, 0.025, { y: h - 0.05 }).box(w - 0.09, 0.05, 0.025, { y: 0.16 });
    b.mat('black', '#262c2a').box(w - 0.09, h - 0.26, 0.012, { y: 0.21 });
    if (!b.detail) return;
    const step = (h - 0.3) / lines.length;
    lines.forEach((t, i) => b.sign(t, Math.min(w - 0.13, t.length * step * 0.42), step * 0.78, { y: h - 0.08 - (i + 1) * step, z: -0.0085, background: '#262c2a', color: i ? '#f3f0e6' : '#f7d25a', font: i ? 'serif' : 'display', glow: 0 }));
  }));
}

/** Menu with pictures of dishes on a stand before the door, lit at night. */
export function menuStand(b: ModelBuilderApi): void {
  b.collideBox(0.55, 1.4, 0.4);
  if (far(b, 0.55, 1.4, 0.1, '#7a2a24')) return;
  b.mat('iron-black').box(0.45, 0.02, 0.34).cylinder(0.022, 0.9, { segments: 6 });
  b.at({ y: 0.82, rx: 0.3 }, () => {
    b.mat('wood-dark').box(0.58, 0.62, 0.04, { bevel: 0.008 }); b.mat('paper', '#fbf7ea').box(0.5, 0.52, 0.004, { y: 0.03, z: -0.022 });
    b.sign('MENÜ', 0.3, 0.07, { y: 0.47, z: -0.026, background: '#fbf7ea', color: '#8f1f24', font: 'serif' });
    if (b.detail) for (let i = 0; i < 6; i++) b.at({ x: ((i % 3) - 1) * -0.155, y: 0.24 - Math.floor(i / 3) * 0.2, z: -0.025, rx: -Math.PI / 2 }, () => { b.mat(GLAZE, pick(['#d8b48a', '#8fb8c8', '#c8d0a0'], i)).box(0.14, 0.002, 0.1, { z: -0.06 }); b.mat(GLAZE, '#ffffff').cylinder(0.042, 0.002, { y: 0.002, z: -0.06, segments: 12 }); b.mat(GLAZE, pick(['#8a3a1c', '#e8a82c', '#c43a18', '#6a9a3a', '#a8641c', '#f0e0b8'], i)).cylinder(0.028, 0.002, { y: 0.004, z: -0.06, segments: 9 }); b.mat('paper', '#6a665c').box(0.1, 0.001, 0.008, { z: 0.004 }); });
    b.mat('led-white', '#fff0d0').box(0.5, 0.012, 0.03, { y: 0.63, z: -0.03 });
  });
  b.light([0, 1.45, -0.25], { color: '#ffe8c0', intensity: 10, range: 3, when: 'night' });
}

/** Large blue water bottles, `n` of them stacked. */
export function waterBottles(b: ModelBuilderApi, n = 6): void {
  if (far(b, 0.9, n > 3 ? 0.95 : 0.48, 0.3, '#5aa0d0')) return;
  b.collideBox(0.9, n > 3 ? 0.95 : 0.48, 0.3);
  for (let i = 0; i < n; i++) b.at({ x: ((i % 3) - 1) * 0.29, y: Math.floor(i / 3) * 0.49 }, () => { if (!b.detail) { b.mat(GLAZE, '#4f9ad0').cylinder(0.135, 0.34, { segments: 10 }).cylinder(0.12, 0.12, { y: 0.34, top: 0.03, segments: 10 }); return; } b.mat(GLAZE, '#4f9ad0').lathe([[0, 0], [0.12, 0], [0.135, 0.02], [0.135, 0.1], [0.127, 0.115], [0.135, 0.13], [0.135, 0.24], [0.127, 0.255], [0.135, 0.27], [0.135, 0.34], [0.045, 0.43], [0.03, 0.445], [0.03, 0.47]], { segments: 14, caps: false }); b.mat(SATIN, '#f4f8fa').cylinder(0.034, 0.03, { y: 0.455, segments: 10 }); b.cylinder(0.1362, 0.09, { y: 0.145, segments: 14, caps: false }); });
}

/** Heap of cardboard boxes, folded and whole, before the shop at closing time. */
export function boxHeap(b: ModelBuilderApi): void {
  b.collideBox(0.9, 0.7, 0.6);
  if (far(b, 0.9, 0.7, 0.6, '#b08a5c')) return;
  for (const [x, y, z, w, h, d, r] of [[-0.2, 0, 0, 0.5, 0.36, 0.4, 0.1], [0.28, 0, 0.05, 0.38, 0.28, 0.34, -0.2], [-0.12, 0.36, 0.02, 0.36, 0.26, 0.3, 0.4], [0.3, 0.28, 0.06, 0.28, 0.2, 0.24, 0.15]] as const) b.at({ x, y, z, ry: r }, () => { b.mat('paper', '#b98f5e').box(w, h, d, { skip: 'b' }); if (b.detail) { b.mat('paper', '#d8c49a').box(0.05, 0.001, d + 0.002, { y: h, skip: 'b' }).box(0.05, h * 0.3, 0.001, { y: h * 0.7, z: -d / 2 - 0.0006, skip: 'k' }); b.mat('paper', '#7a5a38').box(w * 0.4, h * 0.14, 0.001, { x: w * 0.15, y: h * 0.2, z: -d / 2 - 0.0006, skip: 'k' }); } });
  for (let i = 0; i < 4; i++) b.at({ x: 0.05, z: 0.3 + i * 0.012, rx: -0.12, ry: i * 0.05 }, () => b.mat('paper', i % 2 ? '#c49c6a' : '#a98252').box(0.75 - i * 0.05, 0.62 - i * 0.04, 0.009));
}

/** Shop scales with a steel plate and a price display. */
export function shopScales(b: ModelBuilderApi): void {
  if (far(b, 0.34, 0.14, 0.34, '#d8dadb')) return;
  b.mat(SATIN, '#eceeec').box(0.32, 0.085, 0.34, { round: 0.015 }); b.mat('steel').box(0.34, 0.014, 0.25, { y: 0.095, z: -0.03, bevel: 0.004 }).cylinder(0.03, 0.012, { y: 0.084, segments: 8 });
  b.at({ y: 0.06, z: -0.171 }, () => { b.mat('black').box(0.2, 0.035, 0.004, { y: -0.01 }); if (b.detail) { b.mat('led-red'); for (let i = 0; i < 4; i++) b.box(0.014, 0.022, 0.002, { x: 0.06 - i * 0.03, y: -0.004, z: -0.003 }); } });
}

/** Cash register with printer and drawer. */
export function cashRegister(b: ModelBuilderApi): void {
  if (far(b, 0.36, 0.3, 0.36, '#3a3d42')) return;
  b.mat(SATIN, '#33363b').box(0.38, 0.1, 0.4, { bevel: 0.008 }); b.at({ y: 0.1, z: 0.02 }, () => { b.box(0.3, 0.09, 0.26, { taper: [0.95, 0.75], bevel: 0.006 }); });
  b.mat('chrome').box(0.05, 0.012, 0.006, { y: 0.045, z: -0.203 });
  b.at({ y: 0.18, z: 0.1, rx: -0.25 }, () => { b.mat(SATIN, '#1f2226').box(0.24, 0.16, 0.02, { bevel: 0.004 }); b.mat('led-blue', '#a8d8ff').box(0.21, 0.13, 0.002, { y: 0.015, z: 0.0105 }).mat('led-green').box(0.1, 0.03, 0.002, { y: 0.09, z: -0.011 }); });
  if (b.detail) b.at({ y: 0.17, z: 0.08 }, () => { b.mat('paper', '#fdfcf6').box(0.055, 0.05, 0.002, { x: 0.11, y: 0.0, z: -0.02 }); });
}

/** Charcoal grill on legs with skewers over the glow. Anchor `steam`. */
export function charcoalGrill(b: ModelBuilderApi, o: { w?: number } = {}): void {
  const { w = 0.9 } = o, h = 0.78, d = 0.32;
  b.collideBox(w, h + 0.1, d);
  b.anchor('steam', [0, h + 0.2, 0]);
  if (far(b, w, h + 0.1, d, '#33363a')) return;
  b.mat('iron-black'); posts(b, w - 0.06, d, h, 0.028); b.box(w, 0.012, d, { y: h - 0.02 }); for (const z of [-1, 1]) b.box(w, 0.13, 0.01, { y: h - 0.02, z: (z * d) / 2 }); for (const x of [-1, 1]) b.box(0.01, 0.13, d, { x: (x * w) / 2, y: h - 0.02 });
  b.mat('led-amber', '#d8380c').box(w - 0.03, 0.02, d - 0.03, { y: h, skip: 'b' });
  if (!b.detail) return;
  b.mat('black', '#2a2523'); for (let i = 0; i < 46; i++) b.box(0.05, 0.03, 0.04, { x: b.random(-0.46, 0.46) * w, y: h + 0.004, z: b.random(-0.42, 0.42) * d, ry: b.random(0, 3), taper: 0.6, skip: 'b' });
  for (let i = 0; i < 6; i++) b.at({ x: (i - 2.5) * w * 0.15, y: h + 0.112, ry: Math.PI / 2 }, () => { b.mat('steel').box(d + 0.18, 0.003, 0.012, { x: -0.05, y: 0.006 }); if (i % 2) shish(b, 6); else adana(b, 0.22); });
}

/** Baker's window rack on wheels, simit and bread on six trays. */
export function bakeryRack(b: ModelBuilderApi): void {
  const w = 0.7, d = 0.5, h = 1.6;
  b.collideBox(w, h, d);
  if (far(b, w, h, d, '#b8752c')) return;
  b.mat('steel'); posts(b, w, d, h - 0.08, 0.025, 0.08); for (const x of [-1, 1]) for (const z of [-1, 1]) b.at({ x: x * (w / 2 - 0.03), y: 0.04, z: z * (d / 2 - 0.03), rz: Math.PI / 2 }, () => b.mat('rubber').cylinder(0.04, 0.02, { y: -0.01, segments: 8 }));
  const rings = [];
  for (let s = 0; s < 6; s++) { const y = 0.18 + s * 0.24; b.mat('steel').box(w - 0.03, 0.012, d - 0.02, { y }); if (s % 2) for (let i = 0; i < 12; i++) rings.push({ x: ((i % 4) - 1.5) * 0.158, y: y + 0.012, z: (Math.floor(i / 4) - 1) * 0.152, ry: i }); else for (let i = 0; i < (b.detail ? 4 : 1); i++) b.at({ x: 0, y: y + 0.012, z: b.detail ? (i - 1.5) * 0.115 : 0 }, () => loaf(b, { w: 0.42, d: b.detail ? 0.1 : 0.42, color: i % 2 ? FOOD.crust : '#c47a2c' })); }
  if (b.detail) b.instances(rings, () => simitRing(b, { fine: false })); else { b.mat(SATIN, FOOD.crust); for (const s of [1, 3, 5]) b.box(w - 0.1, 0.035, d - 0.08, { y: 0.19 + s * 0.24 }); }
}

/** Three glass jars of coloured sweets. */
export function candyJars(b: ModelBuilderApi): void {
  if (far(b, 0.5, 0.2, 0.15, '#e08a9a')) return;
  for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.17 }, () => { const c = pick([['#e2342c', '#f7c62c'], ['#8ad0b0', '#f2a0c0'], ['#f28a24', '#fff4e0']] as const, i); b.mat(GLAZE, c[0]).cylinder(0.066, 0.12, { y: 0.006, segments: 12 }); if (b.detail) for (const k of [0, 1]) { b.mat(GLAZE, c[k]!); flakes(b, 34, 0.026, () => { const f = b.random(0, 6.28); return [0.0675 * Math.cos(f), b.random(0.015, 0.12), 0.0675 * Math.sin(f), Math.cos(f), 0, Math.sin(f)]; }, { slim: 0.9, tilt: 0.2 }); } b.mat('glass', CLEAR).lathe([[0.072, 0], [0.076, 0.02], [0.076, 0.15], [0.05, 0.17]], { segments: 12, caps: false }); b.mat('chrome').cylinder(0.055, 0.02, { y: 0.168, segments: 12 }); });
}

/** Squeeze bottles of a snack counter: ketchup, mustard, mayonnaise. */
export function sauceBottles(b: ModelBuilderApi): void {
  if (far(b, 0.24, 0.2, 0.08, '#c8302c')) return;
  for (const [i, c] of ['#c8201c', '#f0b81c', '#f8f4e6'].entries()) b.at({ x: (i - 1) * 0.075 }, () => b.mat(SATIN, c).cylinder(0.027, 0.14, { segments: 10 }).cone(0.022, 0.05, { y: 0.14, segments: 10 }));
}

const S = { tags: ['shop'] } as const;
const sell = (d: number): PropDef['spots'] => [{ position: [0, 0, -d / 2 - 0.5] as Vec3, yaw: Math.PI, pose: 'idle', kind: 'counter' }, { position: [0, 0, d / 2 + 0.4] as Vec3, yaw: 0, pose: 'sell', kind: 'seller' }];

/** Equipment of shops and of the pavement before them, by id. */
export const SHOP: PropSet = {
  'street-counter': { about: 'wooden counter with a marble top, 1.8 m', build: (b) => shopCounter(b), spots: sell(0.6), mass: 140, ...S },
  'street-counter-steel': { about: 'steel counter with a marble top, 1.8 m', build: (b) => shopCounter(b, { front: 'steel' }), spots: sell(0.6), mass: 120, ...S },
  'street-glass-counter': { about: 'empty lit glass counter, 1.6 m', build: (b) => glassCounter(b), spots: sell(0.7), mass: 90, tags: ['shop', 'light'] },
  'baklava-counter': { about: 'lit glass counter with baklava, cakes and lokum, 1.8 m', build: (b) => pastryCounter(b), spots: sell(0.7), mass: 110, tags: ['shop', 'light', 'food'] },
  'kebab-counter': { about: 'glass counter with skewers and a döner spit beside it, 2.1 m; node doner.spin', build: (b) => kebabCounter(b), spots: sell(0.7), mass: 190, tags: ['shop', 'light', 'food'] },
  'baklava-tray': { about: 'steel tray of baklava, 40 x 30 cm, four kinds', build: (b, { seed }) => { if (!far(b, 0.4, 0.04, 0.3, '#c98a2c')) baklavaTray(b, seed); }, mass: 3, tags: ['table', 'food'] },
  cake: { about: 'cream cake on a golden plate, three kinds', build: (b, { seed }) => { if (!far(b, 0.24, 0.1, 0.24, '#e8c8b8')) cake(b, seed); }, mass: 1.5, tags: ['table', 'food'] },
  'ice-cream-freezer': { about: 'chest freezer with ice cream under a glass lid, 1.3 m', build: (b, { seed }) => iceCreamFreezer(b, { color: pick(['#1f7ac0', '#c8202c', '#e8902c'], seed) }), spots: sell(0.65)!.slice(0, 1), mass: 70, breaksAt: 6, tags: ['shop', 'light', 'food'] },
  'street-fridge': { about: 'tall lit refrigerator with bottles and cans, 1.95 m', build: (b, { seed }) => drinksFridge(b, { color: pick(['#b8202c', '#1f5fa8', '#2f7a4a'], seed) }), spots: sell(0.62)!.slice(0, 1), mass: 110, breaksAt: 7, tags: ['shop', 'light', 'food'] },
  'soda-crate': { about: 'crate with 24 soda bottles', build: (b, { seed }) => { sodaCrate(b, { color: pick(['#c4242c', '#2f6a3a', '#1f4f9a'], seed), drink: pick(['#8a4a1c', '#c8dcd8', '#e07a1c'], seed) }); b.collideBox(0.42, 0.24, 0.28); }, mass: 14, breaksAt: 2, ...S },
  'soda-crates': { about: 'stack of four soda crates, 1 m', build: (b, { seed }) => { if (!far(b, 0.42, 0.96, 0.28, '#a83a34')) for (let i = 0; i < 4; i++) b.at({ y: i * 0.24, ry: (i % 2) * 0.05 }, () => sodaCrate(b, { color: pick(['#c4242c', '#2f6a3a', '#1f4f9a'], seed + (i > 1 ? 1 : 0)), empty: i < 3 })); b.collideBox(0.42, 0.96, 0.28); }, mass: 40, breaksAt: 3, ...S },
  'gas-bottle': { about: 'gas bottle for homes, 12 kg', build: (b, { seed }) => gasBottle(b, { color: pick(['#7f8f9a', '#d8762c', '#2f6fa8'], seed) }), mass: 24, breaksAt: 3, tags: ['shop', 'backyard'] },
  'gas-bottle-small': { about: 'gas bottle for camping and tea stoves, 2 kg', build: (b) => gasBottle(b, { size: 2, color: '#2f6fa8' }), mass: 4, breaksAt: 1, tags: ['backyard'] },
  'gas-bottle-large': { about: 'gas bottle for restaurants, 45 kg', build: (b) => gasBottle(b, { size: 45 }), mass: 80, breaksAt: 5, tags: ['backyard'] },
  'chalk-board': { about: 'A-frame chalk board with the menu of the day', build: (b) => chalkBoard(b), mass: 8, breaksAt: 1, tags: ['shop', 'cafe'] },
  'menu-stand': { about: 'lit menu with pictures on a stand', build: (b) => menuStand(b), mass: 12, breaksAt: 2, tags: ['shop', 'cafe', 'light'] },
  'water-bottles': { about: 'six large water bottles in two layers', build: (b) => waterBottles(b), mass: 110, breaksAt: 3, ...S },
  'box-heap': { about: 'heap of cardboard boxes', build: (b) => boxHeap(b), mass: 6, breaksAt: 1, tags: ['shop', 'backyard'] },
  'market-scales': { about: 'scales with a steel plate', build: (b) => shopScales(b), mass: 5, tags: ['table', 'shop'] },
  'cash-register': { about: 'cash register with screen', build: (b) => cashRegister(b), mass: 8, tags: ['table', 'shop'] },
  'street-grill': { about: 'grill with kebab skewers over coals, 0.9 m; anchor steam', build: (b) => charcoalGrill(b), spots: [{ position: [0, 0, 0.5], yaw: 0, pose: 'cook', kind: 'stove' }], mass: 30, breaksAt: 3, tags: ['shop', 'food'] },
  'simit-rack': { about: 'rack on wheels with simit and bread, 1.6 m', build: (b) => bakeryRack(b), mass: 45, breaksAt: 3, tags: ['shop', 'food'] },
  'candy-jars': { about: 'three glass jars of sweets', build: (b) => candyJars(b), mass: 3, tags: ['table', 'shop', 'food'] },
  'sauce-bottles': { about: 'ketchup, mustard and mayonnaise', build: (b) => sauceBottles(b), mass: 1, tags: ['table', 'shop'] },
};
