import type { ModelBuilderApi } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { shade } from './produce.ts';
import { GLAZE, SATIN, TAU, ball, bulb, far, pick, posts, sheet } from './shapes.ts';

const COVERS = ['#8f2430', '#1f4f7a', '#2f6b4a', '#d9a32c', '#5a2f6a', '#e8e0cc', '#c2542c', '#23272e', '#7fa6b8', '#b7a57a'] as const;

/** Row of standing books along x, spines to the front. */
export function bookRow(b: ModelBuilderApi, w: number, o: { h?: number; d?: number } = {}): void {
  const { h = 0.21, d = 0.14 } = o;
  if (!b.detail) { b.mat(SATIN, '#7a4a3a').box(w, h, d, { skip: 'b' }); return; }
  for (let x = -w / 2, i = 0; x < w / 2 - 0.02; i++) {
    const t = Math.min(b.random(0.014, 0.042), w / 2 - x), k = b.random(0.78, 1) * h, c = pick(COVERS, i * 7 + Math.floor(b.random(0, 9)));
    b.mat(SATIN, c).box(t - 0.001, k, d, { x: x + t / 2, skip: 'bk' });
    if (i % 2) b.mat(SATIN, i % 4 === 1 ? '#e9cf7a' : '#f3efe2').box(t - 0.006, k * 0.12, 0.002, { x: x + t / 2, y: k * 0.7, z: -d / 2 - 0.0008, skip: 'bktlr' });
    x += t;
  }
}

/** Flat pile of books, covers up. */
export function bookPile(b: ModelBuilderApi, n = 6): void {
  let y = 0;
  for (let i = 0; i < n; i++) { const t = b.random(0.016, 0.034), c = pick(COVERS, Math.floor(b.random(0, 99))); b.at({ y, ry: b.random(-0.12, 0.12) }, () => { b.mat(SATIN, c).box(0.14, t, 0.2, { skip: 'b' }); if (b.detail) { b.mat('paper').box(0.1365, t * 0.72, 0.197, { y: t * 0.14, x: -0.003, skip: 'tb' }); if (i === n - 1) b.mat(SATIN, shade(c, 1.7)).box(0.1, 0.0008, 0.05, { y: t, z: -0.04, skip: 'b' }).mat('paper').box(0.08, 0.0008, 0.016, { y: t, z: 0.05, skip: 'b' }); } }); y += t; }
}

/** Second-hand bookseller's table as in the book market: rows, piles and a crate below. */
export function bookTable(b: ModelBuilderApi, o: { w?: number } = {}): void {
  const { w = 1.8 } = o, d = 0.8, h = 0.76;
  b.collideBox(w, h + 0.1, d);
  if (far(b, w, h + 0.2, d, '#7a5236')) return;
  b.mat('wood-dark').box(w, 0.035, d, { y: h - 0.035 }).box(w, 0.09, 0.02, { y: h - 0.12, z: -d / 2 + 0.02 }); posts(b, w - 0.04, d - 0.04, h - 0.035, 0.055);
  b.at({ y: h, z: 0.24 }, () => { b.mat('wood-dark').box(w, 0.13, 0.3); b.at(0, 0.13, 0, () => bookRow(b, w - 0.04, { d: 0.17 })); });
  b.at({ y: h, z: 0.01 }, () => bookRow(b, w - 0.04, { h: 0.18 }));
  const n = Math.floor(w / 0.2);
  for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * 0.19, y: h, z: -0.24 }, () => bookPile(b, 2 + ((i * 5) % 4)));
  if (b.detail) for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.55, y: 0, z: -0.05 }, () => { b.mat('wood-light').box(0.44, 0.2, 0.3); b.at(0, 0.09, 0, () => bookRow(b, 0.41, { d: 0.2 })); });
}

/** Newspapers and magazines on a sloped rack; headlines are bars, no real titles. */
export function newspaperStand(b: ModelBuilderApi, o: { w?: number } = {}): void {
  const { w = 1.2 } = o, h = 1.35;
  b.collideBox(w, h, 0.5);
  if (far(b, w, h, 0.4, '#d8d4c6')) return;
  b.mat('metal-painted', '#2a4a6a'); for (const x of [-1, 1]) b.at({ x: (x * w) / 2 }, () => b.tube([[0, 0, -0.24], [0, h, 0.16], [0, 0, 0.24]], 0.014, { segments: 5 }));
  for (let r = 0; r < 4; r++) b.at({ y: 0.16 + r * 0.3, z: -0.2 + r * 0.088, rx: 0.29 }, () => {
    b.mat('metal-painted', '#2a4a6a').box(w, 0.02, 0.07, { z: -0.02 }).box(w, 0.05, 0.008, { z: -0.055, y: 0.02 });
    const n = Math.floor(w / 0.24);
    for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * 0.235, y: 0.02, z: -0.02 + (i % 2) * 0.004 }, () => r > 1 ? magazine(b, i + r * 3) : frontPage(b, i + r * 5));
  });
}
/** Upper half of a folded newspaper, upright, 21 x 27 cm. */
export function frontPage(b: ModelBuilderApi, i = 0, w = 0.21, h = 0.27): void {
  b.mat('paper', '#efece1').box(w, h, 0.012, { skip: 'b' });
  if (!b.detail) return;
  const bar = (color: string, x: number, y: number, bw: number, bh: number): void => { b.mat('paper', color).box(bw, bh, 0.001, { x: -x + w / 2 - bw / 2, y, z: -0.0066, skip: 'ktblr' }); };
  bar(pick(['#c4161c', '#1f3f8a', '#1a1a1a'], i), 0.012, h - 0.05, w - 0.024, 0.036);
  bar('#222222', 0.012, h - 0.08, w - 0.06, 0.016);
  bar(pick(['#7a93a8', '#a88a6a', '#6a8a5a'], i), 0.012, h - 0.18, w * 0.52, 0.085);
  for (let k = 0; k < 5; k++) bar('#9a978e', w * 0.6, h - 0.105 - k * 0.016, w * 0.34, 0.007);
  for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) bar('#a5a299', 0.012 + c * 0.065, 0.018 + k * 0.017, 0.056, 0.007);
}
function magazine(b: ModelBuilderApi, i: number): void {
  const c = pick(['#d8324a', '#2a7ab0', '#f0c02c', '#3a9a6a', '#7a3a8a', '#e8762c'], i);
  b.mat(GLAZE, c).box(0.2, 0.26, 0.006, { skip: 'b' });
  if (!b.detail) return;
  b.mat(GLAZE, '#ffffff').box(0.16, 0.03, 0.001, { y: 0.215, z: -0.0035, skip: 'ktblr' });
  b.mat(GLAZE, shade(c, 0.55)); b.at({ y: 0.11, z: -0.0036, rx: -Math.PI / 2 }, () => b.cylinder(0.055, 0.0006, { segments: 12 }));
  b.mat(GLAZE, '#e8c09a'); b.at({ y: 0.125, z: -0.0044, rx: -Math.PI / 2 }, () => b.cylinder(0.03, 0.0006, { segments: 10 }));
}

const GLASS_TONES = ['#d8342a', '#1f6ad0', '#f2a81c', '#1f9a6a', '#8a3fb8', '#e85a9a', '#24a8c8'] as const;

/** Turkish mosaic lamp hanging from (0, 0, 0): ball of coloured glass with brass; glows at night. */
export function mosaicLamp(b: ModelBuilderApi, o: { r?: number; drop?: number; i?: number; light?: boolean } = {}): void {
  const { r = 0.1, drop = 0.25, i = 0, light = false } = o, tone = pick(GLASS_TONES, i), y = -drop - r;
  if (light) b.light([0, y, 0], { color: '#ffc080', intensity: 12, range: 3, when: 'night' });
  b.mat('stained-glass', '#ffffff'); ball(b, r, { y, squash: 0.92, seg: b.detail ? 14 : 7, rings: b.detail ? 8 : 4 });
  if (!b.detail) return;
  b.mat('glass-lit', tone);
  for (const a of [0.34, 0.62]) { const n = 9; b.at({ y }, () => { for (let k = 0; k < n; k++) { const f = ((k + a * 3) / n) * TAU, t = a * Math.PI, s = Math.sin(t) * r * 1.03; b.at({ x: s * Math.cos(f), y: Math.cos(t) * r * 0.96, z: s * Math.sin(f), ry: -f - Math.PI / 2, rx: a < 0.5 ? 0.5 : -0.36 }, () => b.quad([-0.018, 0, 0], [0, 0.026, 0], [0.018, 0, 0], [0, -0.026, 0]).quad([-0.018, 0, 0], [0, -0.026, 0], [0.018, 0, 0], [0, 0.026, 0])); } }); }
  b.mat('brass').lathe([[r * 0.36, y + r * 0.84], [r * 0.4, y + r * 0.9], [r * 0.12, y + r * 1.12], [0.006, y + r * 1.3]], { segments: 10, caps: false }).lathe([[0, y - r * 1.18], [r * 0.1, y - r * 1.08], [r * 0.34, y - r * 0.86]], { segments: 10, caps: false });
  b.cylinder(0.003, drop, { y: -drop, segments: 3 });
}

/** Frame full of mosaic lamps at different heights, 1.6 m wide: the colours of the bazaar at night. */
export function lampStand(b: ModelBuilderApi, o: { w?: number; rows?: number } = {}): void {
  const { w = 1.6, rows = 2 } = o, h = 2.3;
  b.collideBox(w, h, 0.6);
  if (b.lod === 2) { b.mat('glass-lit', '#e8842c').box(w, 1.1, 0.5, { y: 1.1 }); return; }
  b.mat('iron-black'); posts(b, w, 0.6, h, 0.035); for (const z of [-0.28, 0.28]) b.box(w, 0.03, 0.03, { y: h, z }); for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) { b.box(0.03, 0.03, 0.6, { y: h, x }).box(0.03, 0.03, 0.6, { x }); }
  for (const z of [-0.18, 0.18]) b.box(w, 0.018, 0.018, { y: h, z });
  const n = Math.floor(w / 0.27);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * 0.265, y: h, z: r * 0.36 - 0.18 }, () => mosaicLamp(b, { r: pick([0.1, 0.125, 0.085], i + r), drop: 0.12 + ((i * 7 + r * 3) % 5) * 0.16, i: i * 3 + r * 2 }));
  if (b.detail) for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.45, y: 0.75 }, () => tableLamp(b, i + 2)); else b.mat('stained-glass').box(w * 0.8, 0.3, 0.3, { y: 0.8 });
  b.mat('wood-dark').box(w, 0.03, 0.55, { y: 0.72 });
  b.light([0, 1.6, -0.35], { color: '#ffb070', intensity: 20, range: 6, when: 'night' });
}
/** Mosaic table lamp with a brass foot. */
export function tableLamp(b: ModelBuilderApi, i = 0): void {
  b.mat('brass').lathe([[0, 0], [0.06, 0], [0.05, 0.015], [0.015, 0.04], [0.02, 0.09], [0.012, 0.13], [0.04, 0.15]], { segments: 12, caps: false });
  b.at({ y: 0.42 }, () => mosaicLamp(b, { r: 0.085, drop: 0.1, i }));
}

/** Blue glass eye, round, facing the front; `r` metres. */
export function evilEye(b: ModelBuilderApi, r = 0.03, o: { x?: number; y?: number; z?: number } = {}): void {
  b.at({ ...o, rx: -Math.PI / 2 }, () => {
    b.mat(GLAZE, '#123fa8').cylinder(r, r * 0.2, { segments: r > 0.05 ? 20 : 8 });
    b.mat(GLAZE, '#fbfdff').cylinder(r * 0.62, r * 0.03, { y: r * 0.2, segments: r > 0.05 ? 16 : 7 });
    if (b.detail) b.mat(GLAZE, '#4aa8e0').cylinder(r * 0.42, r * 0.03, { y: r * 0.23, segments: 6 }).mat(GLAZE, '#0a0c14').cylinder(r * 0.2, r * 0.03, { y: r * 0.26, segments: 5 });
  });
}

/** Board with evil eye beads of every size on strings. */
export function evilEyeBoard(b: ModelBuilderApi): void {
  b.collideBox(0.9, 1.7, 0.4);
  if (far(b, 0.9, 1.7, 0.1, '#1f4fa8')) return;
  easel(b, 0.9, 1.7, '#e9dcc0');
  b.at({ y: 0.5, z: -0.135, rx: 0.12 }, () => {
    for (let c = 0; c < 6; c++) { const x = (c - 2.5) * 0.14; b.mat('fabric', '#c8a86a').box(0.004, 1.05, 0.004, { x, y: 0.04, z: -0.022 }); for (let k = 0; k < (b.detail ? 5 : 2); k++) evilEye(b, pick([0.045, 0.034, 0.052, 0.028], c + k), { x, y: 0.12 + k * 0.215 + (c % 2) * 0.05, z: -0.026 }); }
  });
}
/** A-shaped stand with a board, for things that hang. */
function easel(b: ModelBuilderApi, w: number, h: number, color: string): void {
  b.mat('wood-dark'); for (const x of [-1, 1]) { b.tube([[x * (w / 2 - 0.03), 0, -0.2], [x * (w / 2 - 0.03), h, 0.01]], 0.018, { segments: 4 }).tube([[x * (w / 2 - 0.06), 0, 0.25], [x * (w / 2 - 0.06), h * 0.92, 0.01]], 0.014, { segments: 4 }); }
  b.at({ y: 0.45, z: -0.145, rx: 0.12 }, () => b.mat('fabric', color).box(w - 0.04, h - 0.45, 0.02, { z: 0.01 }));
}

/** Rack with fridge magnets: little houses, tulips, ferries and domes in bright colours. */
export function magnetBoard(b: ModelBuilderApi): void {
  b.collideBox(0.9, 1.7, 0.4);
  if (far(b, 0.9, 1.7, 0.1, '#b8a888')) return;
  easel(b, 0.9, 1.7, '#3a3f46');
  b.at({ y: 0.5, z: -0.135, rx: 0.12 }, () => { const cols = b.detail ? 9 : 4, rows = b.detail ? 11 : 4; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) b.at({ x: (c - (cols - 1) / 2) * (0.8 / cols), y: 0.05 + r * (1.1 / rows), z: -0.021, s: b.detail ? 1 : 2.2 }, () => magnet(b, r * 5 + c * 3)); });
}
/** One souvenir magnet, 6 cm. */
export function magnet(b: ModelBuilderApi, i: number): void {
  const c = pick(['#d8342a', '#2a7ab8', '#f2b52c', '#2f9a6a', '#e8762c', '#f4f0e4', '#c8508a'], i), k = i % 4;
  b.mat(GLAZE, c);
  if (k === 0) b.box(0.05, 0.03, 0.01, { skip: 'bk' }).mat(GLAZE, '#8f98a4').at({ y: 0.03, s: [1, 1, 0.4] }, () => b.dome(0.02, { segments: 8 }));
  else if (k === 1) b.box(0.034, 0.055, 0.01, { skip: 'bk' }).mat(GLAZE, '#fbf6e6').box(0.01, 0.012, 0.003, { x: -0.008, y: 0.032, z: -0.006, skip: 'bk' }).box(0.01, 0.012, 0.003, { x: 0.008, y: 0.032, z: -0.006, skip: 'bk' });
  else if (k === 2) b.box(0.062, 0.018, 0.01, { skip: 'bk', taper: [1.1, 1] }).mat(GLAZE, '#fbf6e6').box(0.045, 0.014, 0.009, { y: 0.018, skip: 'bk' }).mat(GLAZE, '#d8a01c').box(0.008, 0.022, 0.008, { y: 0.03, skip: 'bk' });
  else b.at({ y: 0.025, rx: -Math.PI / 2 }, () => b.cylinder(0.026, 0.01, { segments: 10 }).mat(GLAZE, '#fbf6e6').cylinder(0.016, 0.003, { y: 0.01, segments: 8 }));
}

/** Souvenir table: plates, eyes, small lamps, tea glasses, scarves at the sides. */
export function souvenirStand(b: ModelBuilderApi): void {
  const w = 1.8, d = 0.9;
  b.collideBox(w, 1, d);
  if (b.lod === 2) { b.mat(SATIN, '#a8382c').box(w, 1.2, d, { skip: 'b' }); return; }
  b.mat('kilim').box(w, 0.74, d, { skip: 'bt' }); b.mat('wood-dark').box(w + 0.04, 0.03, d + 0.04, { y: 0.74 });
  for (let r = 0; r < 2; r++) b.mat('wood-dark').box(w, 0.16 * (r + 1), 0.24, { y: 0.77, z: 0.06 + r * 0.25, skip: 'b' });
  for (let i = 0; i < 6; i++) b.at({ x: (i - 2.5) * 0.28, y: 1.09, z: 0.3, rx: 0.28 }, () => iznikPlate(b, i, 0.115));
  for (let i = 0; i < 5; i++) b.at({ x: (i - 2) * 0.32, y: 0.93, z: 0.05 }, () => tableLamp(b, i));
  for (let i = 0; i < (b.detail ? 14 : 4); i++) evilEye(b, pick([0.03, 0.04, 0.024], i), { x: (i - (b.detail ? 6.5 : 1.5)) * (b.detail ? 0.12 : 0.4), y: 0.82, z: -0.37 + (i % 2) * 0.05 });
  if (b.detail) for (let i = 0; i < 24; i++) b.at({ x: ((i % 12) - 5.5) * 0.14, y: 0.775, z: -0.22 + Math.floor(i / 12) * 0.09, rx: Math.PI / 2.4 }, () => magnet(b, i * 3 + 1));
  for (const s of [-1, 1]) { b.mat('iron-black').cylinder(0.014, 2, { x: s * (w / 2 + 0.08), z: 0.3, segments: 5 }); }
  b.mat('iron-black').box(w + 0.2, 0.025, 0.025, { y: 2, z: 0.3 });
  for (let i = 0; i < 7; i++) b.at({ x: (i - 3) * 0.27, y: 2, z: 0.28 }, () => scarf(b, i, 0.22, 0.75));
  b.mat('iron-black').box(0.02, 0.02, 0.42, { y: 1.99, z: 0.1 });
  bulb(b, 0, 1.75, -0.1, { drop: 0.2 });
}
/** Painted plate standing upright, picture to the front; foot at y = 0. */
export function iznikPlate(b: ModelBuilderApi, i = 0, r = 0.12): void {
  const [ground, ink, dot] = pick([['#f7f5ee', '#1f4fa8', '#c8281c'], ['#1f5fae', '#f7f5ee', '#3fb6c0'], ['#f7f5ee', '#1f8a8a', '#c8281c'], ['#a8241c', '#f7f5ee', '#1f4fa8']] as const, i);
  b.at({ y: r, rx: -Math.PI / 2 }, () => {
    b.mat(GLAZE, ink).lathe([[0, 0], [r * 0.6, 0], [r, 0.018], [r * 0.9, 0.018]], { segments: 20, caps: false }); b.mat(GLAZE, ground).lathe([[r * 0.9, 0.018], [r * 0.6, 0.008], [0, 0.008]], { segments: 20, caps: false });
    if (!b.detail) return;
    b.mat(GLAZE, ink); b.ring(10, r * 0.72, () => b.extrude([[-r * 0.06, 0], [0, r * 0.13], [r * 0.06, 0], [0, -r * 0.13]], 0.003, { y: 0.0105 })); b.ring(6, r * 0.3, () => b.extrude([[-r * 0.09, 0], [0, r * 0.17], [r * 0.09, 0], [0, -r * 0.22]], 0.002, { y: 0.0075 }));
    b.mat(GLAZE, dot); b.ring(6, r * 0.5, () => b.cylinder(r * 0.055, 0.003, { y: 0.007, segments: 6 }), { start: 0.52 }); b.cylinder(r * 0.1, 0.003, { y: 0.0075, segments: 8 });
  });
}

const CLOTH = ['#c8283c', '#1f7a9a', '#e8a62c', '#6a3f9a', '#e87a9a', '#2f8a5a', '#f2e6cc', '#d85a24', '#24407a'] as const;
/** Scarf hanging over a rail at y = 0, down to -h, with fringes. */
export function scarf(b: ModelBuilderApi, i = 0, w = 0.24, h = 0.8): void {
  const c = pick(CLOTH, i), wave = (u: number, v: number): number => 0.018 * Math.sin(u * 12 + i) * (0.3 + v);
  b.mat('fabric', c); sheet(b, b.detail ? 6 : 2, b.detail ? 3 : 1, (u, v) => [(u - 0.5) * w * (1 - 0.12 * v), 0.02 - v * h, wave(u, v) - 0.02]);
  if (!b.detail) return;
  for (const [v, t] of [[0.72, 0.05], [0.84, 0.02], [0.9, 0.02]] as const) { b.mat('fabric', pick(CLOTH, i + 4)); sheet(b, 6, 1, (u, q) => [(u - 0.5) * w * (1 - 0.12 * v), 0.02 - (v + q * t) * h, wave(u, v) - 0.023]); }
  b.mat('fabric', shade(c, 0.8)); for (let k = 0; k < 8; k++) b.box(0.004, 0.05, 0.004, { x: ((k + 0.5) / 8 - 0.5) * w * 0.86, y: 0.02 - h - 0.045, z: wave((k + 0.5) / 8, 1) - 0.02, skip: 'tb' });
}

/** Rail full of scarves, 1.5 m wide. */
export function scarfRack(b: ModelBuilderApi): void {
  rail(b, 1.5, 1.6); if (b.lod === 2) { b.mat(SATIN, '#a84a5a').box(1.4, 0.9, 0.1, { y: 0.7 }); return; }
  for (let i = 0; i < 9; i++) b.at({ x: (i - 4) * 0.155, y: 1.6, z: (i % 2) * 0.015 }, () => scarf(b, i, 0.19, 0.85));
}
function rail(b: ModelBuilderApi, w: number, h: number): void {
  b.collideBox(w, h, 0.5);
  b.mat('chrome'); if (b.lod === 2) return;
  for (const x of [-1, 1]) { b.cylinder(0.014, h, { x: (x * w) / 2, segments: 6 }); b.box(0.03, 0.03, 0.5, { x: (x * w) / 2 }); } b.at({ x: w / 2, y: h, rz: Math.PI / 2 }, () => b.cylinder(0.014, w, { segments: 6 }));
}

/** Rail of clothes on hangers: shirts, coats and dresses side by side. */
export function clothesRail(b: ModelBuilderApi, o: { w?: number } = {}): void {
  const { w = 1.5 } = o, h = 1.55;
  rail(b, w, h);
  if (b.lod === 2) { b.mat('fabric', '#5a6a8a').box(w - 0.1, 0.9, 0.42, { y: 0.6 }); return; }
  const n = b.detail ? Math.round(w / 0.085) : 5;
  for (let i = 0; i < n; i++) b.at({ x: ((i + 0.5) / n - 0.5) * (w - 0.12), y: h, ry: b.random(-0.12, 0.12) }, () => {
    const len = pick([0.72, 0.68, 1.05, 0.75, 0.95], i * 3), c = pick(['#2f4a7a', '#e8e4da', '#8a2f3a', '#3a3d42', '#b8a27a', '#4f7a5a', '#d87a8a', '#6a8ab0', '#e0b84a'], i * 5), t = b.detail ? 0.034 : 0.1;
    b.mat('fabric', c);
    // Body and shoulders seen from the side of the hanger: outline in z and y, thickness along x.
    b.at({ x: t / 2, y: -0.09, rz: Math.PI / 2 }, () => b.extrude([[0, -0.05], [-0.045, -0.21], [-0.34, -0.27], [-0.35, -0.2], [-0.12, -0.17], [-len, -0.21 - (len > 0.9 ? 0.05 : 0)], [-len, 0.21 + (len > 0.9 ? 0.05 : 0)], [-0.12, 0.17], [-0.35, 0.2], [-0.34, 0.27], [-0.045, 0.21], [0, 0.05]], t));
    if (b.detail) b.mat('chrome').tube([[0, 0.02, 0], [0, -0.05, 0], [0, -0.1, 0]], 0.002, { segments: 3 });
  });
}

const RUG: ReadonlyArray<readonly [string, string, string]> = [['#8f1f24', '#1f2f5a', '#e2c48a'], ['#1f3a5f', '#a8322a', '#e8d6ae'], ['#a8482a', '#2f4a3a', '#f0dcae'], ['#5a1a2a', '#c89a3c', '#efe2c4']];
/** Carpet with borders and medallion, picture upwards, w x d, foot at y = 0. */
export function rug(b: ModelBuilderApi, w = 1.2, d = 1.8, i = 0): void {
  const [field, border, line] = pick(RUG, i);
  b.mat('carpet', border).box(w, 0.012, d, { skip: 'b' });
  if (b.lod === 2) return;
  b.mat('carpet', line).box(w * 0.82, 0.001, d - w * 0.18, { y: 0.012, skip: 'bfklr' }).mat('carpet', field).box(w * 0.76, 0.001, d - w * 0.24, { y: 0.0135, skip: 'bfklr' });
  if (!b.detail) return;
  const star = (r: number, y: number, k = 1.5): void => { b.at({ y, s: [1, 1, k] }, () => b.cylinder(r, 0.001, { segments: 8, flat: true })); };
  b.mat('carpet', line); star(w * 0.25, 0.0145); b.mat('carpet', border); star(w * 0.22, 0.016); b.mat('carpet', field); star(w * 0.12, 0.0175); b.mat('carpet', line); star(w * 0.05, 0.019);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.mat('carpet', line); b.at({ x: x * w * 0.36, y: 0.0145, z: z * (d / 2 - w * 0.14) }, () => b.extrude([[-x * w * 0.2, 0], [0, 0], [0, -z * w * 0.2]].slice(0, 3) as Array<[number, number]>, 0.001)); }
  const n = Math.round(d / 0.12); for (let k = 0; k < n; k++) for (const x of [-1, 1]) { b.mat('carpet', k % 2 ? line : field).box(0.035, 0.001, 0.035, { x: x * w * 0.455, y: 0.0125, z: ((k + 0.5) / n - 0.5) * d, ry: 0.785, skip: 'b' }); }
  b.mat('fabric', '#f0e6d0'); for (const z of [-1, 1]) for (let k = 0; k < 20; k++) b.box(0.006, 0.004, 0.05, { x: ((k + 0.5) / 20 - 0.5) * w, z: z * (d / 2 + 0.024), skip: 'b' });
}

/** Pile of folded carpets, 0.7 m high, the top one laid open. */
export function carpetStack(b: ModelBuilderApi): void {
  b.collideBox(1.1, 0.7, 0.8);
  if (far(b, 1.1, 0.7, 0.8, '#8f2a2a')) return;
  const n = b.detail ? 11 : 4, t = 0.66 / n;
  for (let i = 0; i < n; i++) { const [f, e] = pick(RUG, i); b.at({ y: i * t, x: b.random(-0.02, 0.02), z: b.random(-0.02, 0.02) }, () => { b.mat('carpet', i % 2 ? f : e).box(1.05, t * 0.94, 0.72, { bevel: 0.012 }); if (b.detail) b.mat('carpet', pick(RUG, i)[2]).box(0.9, 0.003, 0.725, { y: t * 0.5, skip: 'tb' }); }); }
  b.at({ y: 0.665, ry: Math.PI / 2 }, () => rug(b, 0.7, 1.02, 0));
}
/** Rolled carpets leaning in a basket-like row. */
export function carpetRolls(b: ModelBuilderApi): void {
  b.collideBox(1.1, 1.3, 0.6);
  if (far(b, 1.1, 1.5, 0.5, '#8a3a2c')) return;
  b.mat('wood-dark').box(1.15, 0.12, 0.5).box(1.15, 0.05, 0.05, { y: 0.75, z: -0.2 }); for (const x of [-0.55, 0.55]) b.box(0.05, 0.8, 0.05, { x, z: -0.2 });
  for (let i = 0; i < 6; i++) b.at({ x: (i - 2.5) * 0.18, y: 0.1, z: -0.02 + (i % 2) * 0.1, rx: 0.13, rz: b.random(-0.04, 0.04) }, () => { const h = 1.2 + (i % 3) * 0.18, [f, e, l] = pick(RUG, i); b.mat('carpet', f).cylinder(0.08, h, { segments: 12 }); if (b.detail) { b.mat('carpet', e).cylinder(0.0815, 0.1, { y: h - 0.2, segments: 12, caps: false }).cylinder(0.0815, 0.1, { y: 0.15, segments: 12, caps: false }).mat('carpet', l).cylinder(0.082, 0.02, { y: h - 0.23, segments: 12, caps: false }).cylinder(0.045, 0.004, { y: h, segments: 10 }); } });
}
/** Two carpets hanging on a frame, 2.1 m high, picture to the street. */
export function carpetHung(b: ModelBuilderApi): void {
  b.collideBox(2.4, 2.1, 0.3);
  b.mat('wood-dark'); if (b.lod < 2) { for (const x of [-1.2, 0, 1.2]) b.box(0.05, 2.12, 0.05, { x, z: 0.05 }); for (const x of [-1.2, 1.2]) b.box(0.06, 0.05, 0.5, { x }); }
  b.box(2.45, 0.05, 0.05, { y: 2.1, z: 0.05 });
  for (const [i, x] of [0.6, -0.6].entries()) b.at({ x, y: 1.2, z: 0.02, rx: -Math.PI / 2 }, () => rug(b, 1.1, 1.8, i * 2 + 1));
}

/** Copper ware on a cloth: jugs, trays, coffee pots. */
export function copperTable(b: ModelBuilderApi): void {
  b.collideBox(1.5, 0.75, 0.7);
  if (far(b, 1.5, 1, 0.7, '#b0683a')) return;
  b.mat('kilim').box(1.5, 0.7, 0.7, { skip: 'b' });
  b.at(0, 0.7, 0, () => {
    b.mat('brass', '#c47a44'); for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.42, z: 0.26, y: 0.17, rx: -1.25 }, () => b.lathe([[0, 0], [0.16, 0], [0.175, 0.02], [0.17, 0.021], [0.155, 0.005], [0, 0.005]], { segments: 20, caps: false }));
    for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * 0.34, z: 0.04, s: 0.75 + (i % 2) * 0.3 }, () => { b.mat('brass', i % 2 ? '#c47a44' : undefined).lathe([[0, 0], [0.06, 0], [0.09, 0.08], [0.07, 0.16], [0.032, 0.21], [0.045, 0.27], [0.04, 0.27]], { segments: 14, caps: false }); if (b.detail) b.tube([[0.035, 0.25, 0], [0.11, 0.24, 0], [0.115, 0.13, 0], [0.085, 0.1, 0]], 0.006, { segments: 5, elbow: 0.025 }); });
    for (let i = 0; i < (b.detail ? 6 : 0); i++) b.at({ x: (i - 2.5) * 0.24, z: -0.24, s: 1 + (i % 3) * 0.2 }, () => cezve(b));
  });
}
/** Turkish coffee pot with a long handle to +x, 7 cm high. */
export function cezve(b: ModelBuilderApi, o: { coffee?: boolean } = {}): void {
  b.mat('brass', '#c47a44').lathe([[0, 0], [0.036, 0], [0.038, 0.012], [0.027, 0.045], [0.033, 0.066], [0.03, 0.066], [0.025, 0.045], [0, 0.044]], { segments: 14, caps: false });
  if (o.coffee) b.mat(SATIN, '#5a3319').cylinder(0.028, 0.002, { y: 0.054, segments: 12 });
  b.mat('brass').tube([[0.029, 0.055, 0], [0.16, 0.085, 0]], 0.0045, { segments: 5 });
}

/** Brass shoeshine box of the old masters: domed lids, bottles, foot rest, little pictures; with a stool for the shiner. */
export function shoeshineBox(b: ModelBuilderApi): void {
  b.collideBox(0.75, 0.55, 0.4);
  if (far(b, 0.75, 0.5, 0.4, '#b98d3e')) return;
  b.mat('brass').box(0.7, 0.26, 0.32, { y: 0.06, bevel: 0.012 }).box(0.76, 0.03, 0.38, { y: 0.32, bevel: 0.008 }).box(0.76, 0.04, 0.38, { y: 0.03, bevel: 0.01 });
  for (const x of [-0.31, 0.31]) for (const z of [-0.14, 0.14]) b.sphere(0.022, { x, z, segments: 8 });
  // Foot rest in the middle, bottles with domed caps at both sides.
  b.box(0.06, 0.1, 0.06, { y: 0.35 }).box(0.11, 0.022, 0.26, { y: 0.45, z: -0.02, bevel: 0.006 });
  if (b.detail) for (let i = 0; i < 6; i++) b.at({ x: (i < 3 ? -1 : 1) * (0.12 + (i % 3) * 0.1), y: 0.35, z: 0.06 }, () => { b.mat('glass', pick(['#6a3a1c', '#1a1a1c', '#8a4a24'], i)).cylinder(0.034, 0.08, { segments: 10 }); b.mat('brass').cylinder(0.037, 0.018, { y: 0.08, segments: 10 }).dome(0.034, { y: 0.098, rise: 0.04, segments: 10 }).sphere(0.009, { y: 0.134, segments: 6 }); });
  if (b.detail) {
    for (let i = 0; i < 5; i++) b.at({ x: (i - 2) * 0.135, y: 0.19, z: -0.163, rx: -Math.PI / 2 }, () => { b.mat('gold').torus(0.046, 0.005, { segments: 14 }).mat(GLAZE, pick(['#8f1f2c', '#1f5f8a', '#2f7a4a'], i)).cylinder(0.042, 0.003, { segments: 12 }).mat('gold').dome(0.014, { y: 0.003, rise: 0.008, segments: 7 }); });
    for (const x of [-0.24, -0.14, 0.16]) b.at({ x, y: 0.35, z: -0.1, ry: x * 3 }, () => { b.mat('wood-dark').box(0.05, 0.02, 0.13, { y: 0.018, bevel: 0.005 }).mat('black').box(0.044, 0.02, 0.12, { skip: 't' }); });
  }
  b.at({ z: 0.55 }, () => { b.mat('wood-dark'); posts(b, 0.3, 0.26, 0.24, 0.03); b.mat('leather', '#7a2a24').box(0.32, 0.05, 0.28, { y: 0.24, round: 0.02 }); });
}

/** Revolving rack of postcards, 1.7 m. */
export function postcardRack(b: ModelBuilderApi): void {
  b.collideCylinder(0.25, 1.7);
  if (far(b, 0.4, 1.7, 0.4, '#a8b4bc')) return;
  b.mat('steel').cylinder(0.018, 1.7, { segments: 6 }).cylinder(0.22, 0.03, { segments: 14 });
  const SKY = ['#8fc4e8', '#f2b27a', '#5a7ab0', '#f4d7a0'], SEA = ['#2f6f9a', '#a8563a', '#24406a', '#c88a4a'];
  for (let r = 0; r < 5; r++) b.mat('steel').box(0.3, 0.008, 0.012, { y: 0.545 + r * 0.22 }).box(0.012, 0.008, 0.3, { y: 0.545 + r * 0.22 });
  for (let r = 0; r < 5; r++) b.ring(4, 0.15, (_, k) => b.at({ y: 0.55 + r * 0.22, rx: 0.12 }, () => { for (const x of [-0.057, 0.057]) b.at({ x }, () => { const i = r * 3 + k + (x > 0 ? 1 : 0); b.mat(GLAZE, pick(SKY, i)).box(0.105, 0.148, 0.006, { skip: 'b' }); if (b.detail) { b.mat(GLAZE, pick(SEA, i)).box(0.105, 0.045, 0.001, { z: -0.0036, skip: 'bktlr' }); b.mat(GLAZE, '#4a4650').box(0.05, 0.02, 0.001, { x: 0.01, y: 0.045, z: -0.0036, skip: 'bk' }).at({ x: 0.01, y: 0.065, z: -0.0034, s: [1, 1, 0.06] }, () => b.dome(0.018, { segments: 8 })); } }); }));
}

/** Balls, buckets and toys in nets: beach shop and bazaar. */
export function toyStand(b: ModelBuilderApi): void {
  b.collideBox(1.1, 1.8, 0.5);
  if (far(b, 1.1, 1.6, 0.5, '#d8a03a')) return;
  b.mat('chrome'); posts(b, 1.1, 0.5, 1.8, 0.022);
  for (let r = 0; r < 4; r++) { b.mat('chrome').box(1.1, 0.014, 0.5, { y: 0.2 + r * 0.42 }); for (let i = 0; i < 5; i++) b.at({ x: (i - 2) * 0.21, y: 0.214 + r * 0.42, z: -0.08 }, () => { const c = pick(['#e2342c', '#2a7ad0', '#f7c62c', '#2fa85a', '#f2689a', '#f28a24'], i * 5 + r); b.mat(GLAZE, c); if ((r + i) % 3 === 0) ball(b, 0.095, { y: 0.095, seg: 10, rings: 6 }); else if ((r + i) % 3 === 1) { b.cylinder(0.06, 0.13, { top: 0.085, segments: 10 }); if (b.detail) b.mat('white').tube([[0.082, 0.125, 0], [0.05, 0.2, 0], [-0.05, 0.2, 0], [-0.082, 0.125, 0]], 0.004, { segments: 4 }); } else { b.box(0.15, 0.05, 0.09, { y: 0.02, round: 0.015 }).mat(GLAZE, shade(c, 1.5)).box(0.07, 0.045, 0.08, { y: 0.065, round: 0.012 }).mat('rubber'); for (const x of [-0.045, 0.045]) for (const z of [-0.047, 0.047]) b.at({ x, y: 0.022, z, rx: Math.PI / 2 }, () => b.cylinder(0.022, 0.012, { y: -0.006, segments: 8 })); } }); }
}

const P = { breaksAt: 4, mass: 40, tags: ['market', 'shop'] } as const;
const at = (z: number): PropDef['spots'] => [{ position: [0, 0, z], yaw: Math.PI, pose: 'idle', kind: 'counter' }];

/** Things for sale that are not food, by id. */
export const WARES: PropSet = {
  'bookseller-table': { about: "second-hand bookseller's table with rows and piles, 1.8 m", build: (b) => bookTable(b), spots: at(-0.85), ...P, mass: 120 },
  'book-pile': { about: 'pile of six books', build: (b) => { if (!far(b, 0.14, 0.15, 0.2, '#7a4a3a')) bookPile(b); }, mass: 3, tags: ['table'] },
  'newspaper-stand': { about: 'rack with newspapers and magazines, 1.2 m', build: (b) => newspaperStand(b), spots: at(-0.8), ...P },
  'souvenir-stand': { about: 'souvenir table: painted plates, lamps, evil eyes, magnets, scarves; 1.8 m', build: (b) => souvenirStand(b), spots: at(-0.9), ...P, tags: ['market', 'shop', 'light'], mass: 90 },
  'lamp-stand': { about: 'frame with ten lamps of coloured glass, 1.6 m; glows at night', build: (b) => lampStand(b), spots: at(-0.8), ...P, tags: ['market', 'shop', 'light'] },
  'evil-eye-board': { about: 'board with blue evil eye beads', build: (b) => evilEyeBoard(b), ...P, mass: 14 },
  'magnet-board': { about: 'board with a hundred fridge magnets', build: (b) => magnetBoard(b), ...P, mass: 14 },
  'postcard-rack': { about: 'revolving rack of postcards, 1.7 m', build: (b) => postcardRack(b), ...P, mass: 12 },
  'scarf-rack': { about: 'rail with nine scarves, 1.5 m', build: (b) => scarfRack(b), ...P, mass: 14 },
  'clothes-rail': { about: 'rail with clothes on hangers, 1.5 m', build: (b) => clothesRail(b), ...P, mass: 25 },
  'carpet-stack': { about: 'pile of folded carpets', build: (b) => carpetStack(b), ...P, mass: 90 },
  'bazaar-carpet-rolls': { about: 'six rolled carpets in a wooden rack', build: (b) => carpetRolls(b), ...P, mass: 110 },
  'carpet-hung': { about: 'two carpets on a frame, 2.4 m wide', build: (b) => carpetHung(b), ...P },
  rug: { about: 'carpet on the ground, 1.2 x 1.8 m, four patterns', build: (b, { seed }) => rug(b, 1.2, 1.8, seed), tags: ['shop', 'room'], mass: 9 },
  'copper-table': { about: 'copper jugs, trays and coffee pots on a kilim, 1.5 m', build: (b) => copperTable(b), spots: at(-0.8), ...P },
  'shoeshine-box': { about: 'brass shoeshine box with foot rest, bottles and brushes, stool behind', build: (b) => shoeshineBox(b), spots: [{ position: [0, 0, -0.45], yaw: Math.PI, pose: 'idle', kind: 'counter' }, { position: [0, 0.27, 0.55], yaw: 0, pose: 'sit', kind: 'seller' }], ...P, mass: 18, tags: ['market', 'historic'] },
  'toy-stand': { about: 'shelf with balls, buckets and toy cars, 1.1 m', build: (b) => toyStand(b), ...P },
};
