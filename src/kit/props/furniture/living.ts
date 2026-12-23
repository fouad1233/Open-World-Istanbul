/** Living room: seats, tables, television, wall unit, carpet. */
import type { Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { goodsRow, teaGlass } from './goods.ts';
import { type B, board, flat, fronts, handle, legs, moving, panel, pick, plain, rod, seat, shell, stand, turned } from './parts.ts';

const WALNUT = '#6b4429';

export interface SofaOptions {
  /** Outer width, metres. */
  w?: number;
  color?: string;
  /** Loose cushions. */
  accent?: string;
}

/** Sofa with carved walnut frame, buttoned back and turned feet, the pride of the guest room; an armchair when narrow. */
export function carvedSofa(b: B, o: SofaOptions = {}): void {
  const { w = 2, color = '#7f2d33', accent = '#d3ab5a' } = o, d = 0.82, n = Math.max(1, Math.round((w - 0.3) / 0.6)), sw = (w - 0.28) / n;
  b.collideBox(w, 0.45, d).collideBox(w, 0.55, 0.2, { y: 0.45, z: 0.31 });
  if (plain(b, ['fabric', color, w, 0.45, d], ['fabric', color, w, 0.55, 0.2, 0, 0.45, 0.31], ['fabric', color, 0.14, 0.22, d, -w / 2 + 0.07, 0.45], ['fabric', color, 0.14, 0.22, d, w / 2 - 0.07, 0.45])) return;
  b.mat('wood-dark', WALNUT);
  for (const x of [-1, 1]) for (const z of [-0.33, 0.33]) turned(b, [[0.02, 0], [0.035, 0.03], [0.022, 0.07], [0.04, 0.12]], x * (w / 2 - 0.09), 0, z, 8);
  b.box(w - 0.04, 0.07, d - 0.06, { y: 0.115, bevel: 0.012 });
  b.mat('fabric', color).box(w - 0.24, 0.12, d - 0.12, { y: 0.18 });
  for (let i = 0; i < n; i++) b.box(sw - 0.008, 0.16, 0.6, { x: -((n - 1) / 2) * sw + i * sw, y: 0.29, z: -0.1, round: 0.055 });
  b.at({ y: 0.4, z: 0.22, rx: 0.16 }, (c) => {
    c.box(w - 0.26, 0.46, 0.14, { round: 0.06 });
    for (let i = 0, k = Math.round(w / 0.2); i < k; i++) for (const y of [0.16, 0.31]) c.tint(accent).sphere(0.011, { x: -w / 2 + 0.2 + (i + (y > 0.2 ? 0.5 : 0)) * ((w - 0.4) / k), y, z: -0.066, segments: 6 });
    // Crest: a low carved arch with a rosette.
    c.mat('wood-dark', WALNUT);
    rod(c, [[-w / 2 + 0.07, 0.42, 0.02], [-w / 4, 0.475, 0.02], [0, 0.53, 0.02], [w / 4, 0.475, 0.02], [w / 2 - 0.07, 0.42, 0.02]], 0.03, 8);
    c.at({ y: 0.54, z: -0.012, rx: -Math.PI / 2 }, () => c.cylinder(0.055, 0.02, { segments: 12 }).ring(8, 0.035, () => c.sphere(0.013, { y: 0.02, segments: 6 })));
  });
  b.mirrorX(() => {
    b.mat('fabric', color).box(0.12, 0.3, d - 0.16, { x: w / 2 - 0.08, y: 0.2, round: 0.05 });
    b.mat('wood-dark', WALNUT);
    rod(b, [[w / 2 - 0.08, 0.2, -0.35], [w / 2 - 0.08, 0.46, -0.35], [w / 2 - 0.08, 0.53, -0.29], [w / 2 - 0.08, 0.53, 0.2], [w / 2 - 0.08, 0.8, 0.32]], 0.03, 8);
  });
  if (n < 2) return;
  for (const s of [-1, 1]) b.at({ x: s * (w / 2 - 0.3), y: 0.46, z: 0.03, rx: 0.35, ry: -s * 0.25 }, (c) => c.mat('kilim').box(0.4, 0.38, 0.11, { round: 0.05 }));
}

/** Low modern corner sofa: long side w, short side to the left end, open to the front. */
export function cornerSofa(b: B, o: SofaOptions = {}): void {
  const { w = 2.6, color = '#8b8f8e', accent = '#c9803a' } = o, d = 2, s = 0.9, z0 = d / 2 - s / 2;
  b.collideBox(w, 0.42, s, { z: z0 }).collideBox(w, 0.4, 0.22, { y: 0.42, z: d / 2 - 0.11 }).collideBox(s, 0.42, d - s, { x: -w / 2 + s / 2, z: -s / 2 });
  if (plain(b, ['fabric', color, w, 0.42, s, 0, 0, z0], ['fabric', color, w, 0.4, 0.22, 0, 0.42, d / 2 - 0.11], ['fabric', color, s, 0.42, d - s, -w / 2 + s / 2, 0, -s / 2])) return;
  b.mat('black').box(w - 0.1, 0.06, s - 0.1, { z: z0 }).box(s - 0.1, 0.06, d - 0.1, { x: -w / 2 + s / 2 });
  b.mat('fabric', color).box(w, 0.2, s, { y: 0.06, z: z0, bevel: 0.015 }).box(s, 0.2, d - s, { x: -w / 2 + s / 2, y: 0.06, z: -s / 2, bevel: 0.015 });
  b.box(w, 0.56, 0.2, { y: 0.2, z: d / 2 - 0.1, round: 0.06 }).box(0.2, 0.42, s, { x: w / 2 - 0.1, y: 0.2, z: z0, round: 0.06 }).box(0.2, 0.56, d - 0.24, { x: -w / 2 + 0.1, y: 0.2, z: -0.1, round: 0.06 });
  const cw = (w - s - 0.2) / 2;
  for (let i = 0; i < 2; i++) b.box(cw - 0.01, 0.17, s - 0.22, { x: w / 2 - 0.2 - cw * (i + 0.5), y: 0.26, z: z0 - 0.1, round: 0.05 }).at({ x: w / 2 - 0.2 - cw * (i + 0.5), y: 0.42, z: d / 2 - 0.26, rx: 0.2 }, (c) => c.box(cw - 0.02, 0.38, 0.15, { round: 0.06 }));
  b.box(s - 0.21, 0.17, d - 0.22, { x: -w / 2 + s / 2 + 0.1, y: 0.26, z: -0.1, round: 0.05 });
  b.mat('fabric', accent).at({ x: w / 2 - 0.36, y: 0.43, z: d / 2 - 0.45, rx: 0.35, ry: 0.35 }, (c) => c.box(0.42, 0.4, 0.12, { round: 0.055 }));
  b.tint('#e9e2d0').at({ x: -w / 2 + 0.36, y: 0.43, z: 0.1, rz: 0.3, ry: 1.4 }, (c) => c.box(0.42, 0.4, 0.12, { round: 0.055 }));
}

/** High-backed wing chair for reading. */
export function wingChair(b: B, o: { color?: string } = {}): void {
  const { color = '#4c6a5e' } = o;
  b.collideBox(0.74, 0.44, 0.75).collideBox(0.74, 0.66, 0.2, { y: 0.44, z: 0.27 });
  if (plain(b, ['fabric', color, 0.74, 0.44, 0.75], ['fabric', color, 0.7, 0.66, 0.16, 0, 0.44, 0.28])) return;
  b.mat('wood-dark');
  legs(b, 0.62, 0.62, 0.16, 0.045);
  b.mat('fabric', color).box(0.68, 0.16, 0.66, { y: 0.15, bevel: 0.02 }).box(0.54, 0.16, 0.6, { y: 0.29, z: -0.06, round: 0.06 });
  b.at({ y: 0.36, z: 0.23, rx: 0.18 }, (c) => {
    c.box(0.62, 0.76, 0.14, { round: 0.06 });
    for (const s of [-1, 1]) c.box(0.09, 0.42, 0.26, { x: s * 0.31, y: 0.32, z: -0.14, round: 0.04 });
  });
  for (const s of [-1, 1]) b.box(0.12, 0.38, 0.6, { x: s * 0.31, y: 0.24, z: -0.03, round: 0.055 });
}

/** Floor sofa of an old house: low bench under a kilim with a row of hard cushions. */
export function sedir(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 2.4, color = '#e9e2d0' } = o, d = 0.8;
  b.collideBox(w, 0.42, d);
  if (plain(b, ['kilim', undefined, w, 0.42, d], ['kilim', undefined, w, 0.4, 0.16, 0, 0.42, d / 2 - 0.1])) return;
  b.mat('wood-dark').box(w - 0.04, 0.26, d - 0.04).mat('kilim').box(w, 0.17, d, { y: 0.25, round: 0.05 });
  b.mat('fabric', color).box(w, 0.2, 0.012, { y: 0.06, z: -d / 2 + 0.004 });
  const n = Math.round(w / 0.6);
  for (let i = 0; i < n; i++) b.mat('kilim').at({ x: -w / 2 + (i + 0.5) * (w / n), y: 0.41, z: d / 2 - 0.13, rx: 0.14 }, (c) => c.box(w / n - 0.02, 0.38, 0.16, { round: 0.06 }));
}

/** Low table with a lace doily, a vase and a bowl of sweets. */
export function doilyTable(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 1, color = WALNUT } = o, d = 0.55, h = 0.44;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', color, w, 0.05, d, 0, h - 0.05], ['wood-dark', color, w - 0.1, 0.03, d - 0.1, 0, 0.12])) return;
  b.mat('wood-dark', color);
  for (const x of [-1, 1]) for (const z of [-1, 1]) turned(b, [[0.016, 0], [0.026, 0.05], [0.018, 0.12], [0.032, 0.28], [0.03, h - 0.03]], x * (w / 2 - 0.06), 0, z * (d / 2 - 0.06), 8);
  b.box(w - 0.08, 0.05, d - 0.08, { y: h - 0.075 }).box(w, 0.026, d, { y: h - 0.026, bevel: 0.008 }).box(w - 0.12, 0.015, d - 0.12, { y: 0.12 });
  doily(b, 0.2, 0, h + 0.001, 0);
  b.mat('iznik');
  turned(b, [[0.03, 0], [0.055, 0.06], [0.022, 0.13], [0.032, 0.16]], 0, h, 0, 14);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = 0.03 + (i % 3) * 0.02;
    b.mat('plastic', '#4c7a3c').tube([[0, h + 0.14, 0], [Math.cos(a) * r, h + 0.26, Math.sin(a) * r]], 0.003, { segments: 3 }).tint(pick(['#d84a5c', '#e9b9c2', '#f1e4cf'], i)).sphere(0.024, { x: Math.cos(a) * r, y: h + 0.25, z: Math.sin(a) * r, segments: 7 });
  }
  b.mat('glass', '#cfe3df');
  turned(b, [[0.03, 0], [0.07, 0.03], [0.085, 0.06]], w * 0.3, h, 0.05, 14);
  for (let i = 0; i < 7; i++) b.mat('plastic', pick(['#c9302c', '#e2b32c', '#2f8f5b', '#d8742a'], i)).sphere(0.014, { x: w * 0.3 + Math.cos(i * 2) * 0.034, y: h + 0.015 + (i % 2) * 0.014, z: 0.05 + Math.sin(i * 2) * 0.034, segments: 6 });
  teaGlass(b, -w * 0.32, h, -0.1);
}

/** Crocheted lace: a scalloped round of cotton. */
export function doily(b: B, r: number, x: number, y: number, z: number): void {
  if (!b.detail) return;
  b.mat('paper', '#f6f1e4').cylinder(r * 0.86, 0.001, { x, y, z, segments: 18 }).at(x, y, z, (c) => c.ring(14, r * 0.86, () => c.cylinder(r * 0.16, 0.0015, { segments: 8 })));
  b.tint('#d9d0ba').torus(r * 0.6, 0.0016, { x, y: y + 0.001, z, segments: 16 });
}

/** Three small tables that slide under each other. */
export function nestingTables(b: B, o: { color?: string } = {}): void {
  const { color = WALNUT } = o;
  b.collideBox(0.55, 0.56, 0.38);
  if (plain(b, ['wood-dark', color, 0.55, 0.56, 0.38])) return;
  b.mat('wood-dark', color);
  [0.55, 0.45, 0.35].forEach((w, i) => b.at(0, 0, -i * 0.07, (c) => {
    const h = 0.56 - i * 0.06;
    board(c, w, 0.02, 0.36, 0, h - 0.02);
    for (const s of [-1, 1]) c.box(0.022, h - 0.02, 0.022, { x: s * (w / 2 - 0.02), z: -0.15 }).box(0.022, h - 0.02, 0.022, { x: s * (w / 2 - 0.02), z: 0.15 }).box(0.022, 0.02, 0.32, { x: s * (w / 2 - 0.02), y: 0.03 });
  }));
}

/** Woven carpet with border, medallion and fringe; lies flat. */
export function carpet(b: B, o: { w?: number; d?: number; color?: string; border?: string; field?: string } = {}): void {
  const { w = 2.4, d = 1.6, color = '#8f2a26', border = '#23304c', field = '#dcc79a' } = o;
  if (plain(b, ['carpet', color, w, 0.012, d])) return;
  b.mat('carpet', border).box(w, 0.01, d, { bevel: 0.003 });
  let y = 0.0105;
  const lay = (tint: string, lw: number, ld: number): void => { b.mat('carpet', tint); flat(b, lw, ld, 0, y, 0); y += 0.0006; };
  lay(field, w - 0.1, d - 0.1); lay(border, w - 0.14, d - 0.14); lay(color, w - 0.44, d - 0.44);
  const ellipse = (tint: string, rx: number, rz: number, n = 24): void => {
    b.mat('carpet', tint).polygon(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = 1 + 0.08 * Math.cos(a * 8); return [Math.cos(a) * rx * k, y, -Math.sin(a) * rz * k] as const; }));
    y += 0.0006;
  };
  ellipse(field, w * 0.24, d * 0.27); ellipse(border, w * 0.215, d * 0.235); ellipse(color, w * 0.13, d * 0.14); ellipse(field, w * 0.06, d * 0.065, 12);
  // Flowers in the border and corner pieces.
  const star = (x: number, z: number, r: number, tint: string): void => { b.mat('carpet', tint).polygon([[x + r, y, z], [x, y, z - r], [x - r, y, z], [x, y, z + r]]); };
  const nx = Math.round((w - 0.3) / 0.16), nz = Math.round((d - 0.3) / 0.16);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) star(-(w - 0.29) / 2 + (i * (w - 0.29)) / nx, (s * (d - 0.29)) / 2, 0.05, i % 2 ? field : color);
  for (let i = 1; i < nz; i++) for (const s of [-1, 1]) star((s * (w - 0.29)) / 2, -(d - 0.29) / 2 + (i * (d - 0.29)) / nz, 0.05, i % 2 ? field : color);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const cx = x * (w / 2 - 0.23), cz = z * (d / 2 - 0.23), p: Vec3 = [cx - x * w * 0.17, y, cz], q: Vec3 = [cx, y, cz - z * d * 0.2];
    b.mat('carpet', border).tri([cx, y, cz], x * z < 0 ? p : q, x * z < 0 ? q : p);
  }
  b.mat('fabric', '#e6dcc0');
  for (const s of [-1, 1]) for (let i = 0, n = Math.round(d / 0.05); i < n; i++) flat(b, 0.07, 0.022, s * (w / 2 + 0.034), 0.004, -d / 2 + (i + 0.5) * (d / n));
}

/** Flat television on its foot, or on the wall without it. The glowing image is the node `picture`: a football match. */
export function television(b: B, o: { w?: number; foot?: boolean } = {}): void {
  const { w = 1.1, foot = true } = o, h = w * 0.58, y0 = foot ? 0.07 : 0;
  if (plain(b, ['black', undefined, w, h, 0.05, 0, y0])) return;
  b.mat('black').box(w, h, 0.035, { y: y0, bevel: 0.006 }).box(w * 0.5, h * 0.5, 0.03, { y: y0 + h * 0.15, z: 0.03 });
  if (foot) for (const s of [-1, 1]) b.box(0.03, 0.012, 0.22, { x: s * w * 0.32 }).box(0.03, 0.07, 0.03, { x: s * w * 0.32 });
  b.mat('glass-dark');
  panel(b, w - 0.02, h - 0.03, 0, y0 + 0.018, -0.0185);
  moving(b, 'picture', [0, y0 + 0.02, -0.02], (c) => match(c, w - 0.03, h - 0.035));
}

/** Television picture: grass in stripes, stands, lines, two teams. */
function match(b: B, w: number, h: number): void {
  const at = (tint: string, pw: number, ph: number, x: number, y: number, z: number): void => { b.mat('led-white', tint); panel(b, pw, ph, x, y, z); };
  for (let i = 0; i < 8; i++) at(i % 2 ? '#3f9a3c' : '#358a35', w / 8, h * 0.74, -w / 2 + (i + 0.5) * (w / 8), 0, 0);
  at('#3a4666', w, h * 0.2, 0, h * 0.8, 0);
  for (let i = 0; i < 22; i++) at(['#c9d2e8', '#c8352b', '#e7b52c', '#7f8fb0'][i % 4]!, w * 0.02, h * 0.025, -w * 0.47 + ((i * 7) % 22) * w * 0.0445, h * (0.83 + (i % 4) * 0.04), -0.0006);
  at('#e8f0f4', w, h * 0.06, 0, h * 0.74, -0.0004);
  at('#dff0dc', w, h * 0.012, 0, h * 0.68, -0.0006); at('#dff0dc', w * 0.008, h * 0.68, 0, 0, -0.0006); at('#dff0dc', w, h * 0.014, 0, h * 0.08, -0.0006);
  for (let i = 0; i < 10; i++) {
    const x = -w * 0.38 + ((i * 37) % 80) * w * 0.0096, y = h * (0.12 + ((i * 23) % 47) * 0.01), k = h * (0.11 - (y / h) * 0.06);
    at(i % 2 ? '#f4d03a' : '#d8302a', k * 0.42, k * 0.55, x, y + k * 0.45, -0.001); at(i % 2 ? '#1d2c5a' : '#f4f4f4', k * 0.36, k * 0.45, x, y, -0.001);
  }
  at('#ffffff', h * 0.016, h * 0.016, w * 0.06, h * 0.3, -0.0014);
  at('#16203c', w * 0.24, h * 0.07, w * 0.35, h * 0.9, -0.0016); at('#f4f4f4', w * 0.05, h * 0.04, w * 0.35, h * 0.915, -0.002);
}

/** Low cabinet for the television with a row of drawers and a satellite receiver. */
export function televisionStand(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 1.5, color = WALNUT } = o, h = 0.46, d = 0.42;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', color, w, h, d])) return;
  b.mat('wood-dark', color).at(0, 0.07, 0, (c) => shell(c, w, h - 0.07, d));
  legs(b, w - 0.1, d - 0.08, 0.07, 0.04);
  b.box(0.02, h - 0.09, d - 0.03, { x: -w / 6, y: 0.08 }).box(0.02, h - 0.09, d - 0.03, { x: w / 6, y: 0.08 });
  for (const s of [-1, 1]) b.at(s * w / 3, 0, 0, (c) => fronts(c, w / 3 - 0.03, h - 0.11, 1, { mat: 'wood-dark', tint: color, y: 0.09, z: -d / 2 + 0.002, rows: 2, handle: 'knob' }));
  b.box(w / 3 - 0.02, 0.016, d - 0.04, { y: 0.27 }).mat('black').box(0.3, 0.045, 0.2, { y: 0.286, z: -0.05 }).mat('led-green');
  panel(b, 0.05, 0.012, 0.08, 0.3, -0.151);
  goodsRow(b, 'books', w / 3 - 0.06, 0.16, 0.2, 7, 0.09, -0.12);
}

/** The wall unit every family has: glass doors (nodes `door`, `door2`) with the good glasses, drawers, books, space for the television. */
export function wallUnit(b: B, o: { w?: number; color?: string; seed?: number } = {}): void {
  const { w = 2.8, color = WALNUT, seed = 0 } = o, h = 2.05, d = 0.42, side = 0.7, mid = w - 2 * side, z = 0;
  b.collideBox(w, 0.6, d).collideBox(side, h, d, { x: -(w - side) / 2 }).collideBox(side, h, d, { x: (w - side) / 2 });
  if (plain(b, ['wood-dark', color, w, h, d])) return;
  b.mat('wood-dark', color).box(w - 0.04, 0.07, d - 0.06, { z: 0.02 });
  for (const s of [-1, 1]) b.at(s * (w - side) / 2, 0.07, z, (c) => {
    c.mat('wood-dark', color);
    shell(c, side, h - 0.07, d);
    c.box(side + 0.05, 0.04, d + 0.03, { y: h - 0.07, bevel: 0.01 }).box(side - 0.04, 0.02, d - 0.04, { y: 0.6 });
    fronts(c, side - 0.02, 0.58, 1, { mat: 'wood-dark', tint: color, y: 0.02, z: -d / 2 + 0.001, rows: 3, handle: 'knob' });
    for (const y of [1.02, 1.42]) c.mat('glass', '#d8ecee').box(side - 0.05, 0.007, d - 0.06, { y });
    c.mat('chrome', '#8d949a').box(side - 0.05, h - 0.75, 0.003, { y: 0.63, z: d / 2 - 0.024 });
    for (let i = 0; i < 6; i++) turned(c.mat('glass', '#e8f0f0'), [[0.026, 0], [0.005, 0.008], [0.005, 0.06], [0.028, 0.09], [0.03, 0.14]], -0.25 + i * 0.1, 1.028, i % 2 ? 0.03 : -0.06, 9);
    for (let i = 0; i < 3; i++) c.mat('iznik').at({ x: -0.21 + i * 0.21, y: 0.73, z: 0.1, rx: -Math.PI / 2 + 0.2 }, () => c.cylinder(0.05, 0.012, { top: 0.095, segments: 14 }));
    for (let i = 0; i < 5; i++) c.mat('white', '#f4f1e8').cylinder(0.022, 0.05, { x: -0.22 + i * 0.11, y: 0.62, z: -0.09, top: 0.034, segments: 9 });
    turned(c.mat('gold'), [[0.05, 0], [0.02, 0.02], [0.06, 0.1], [0.02, 0.2], [0.03, 0.24]], 0, 1.428, 0, 12);
    moving(c, 'door', [s * side / 2, 0.63, -d / 2], (k) => {
      const kw = side - 0.02, kh = h - 0.75, x = -s * side / 2;
      k.mat('wood-dark', color).box(kw, 0.06, 0.022, { x, z: 0.01 }).box(kw, 0.06, 0.022, { x, y: kh - 0.06, z: 0.01 }).box(0.055, kh, 0.022, { x: x - kw / 2 + 0.028, z: 0.01 }).box(0.055, kh, 0.022, { x: x + kw / 2 - 0.028, z: 0.01 });
      k.mat('glass').box(kw - 0.11, kh - 0.12, 0.004, { x, y: 0.06, z: 0.01 });
      k.mat('brass').sphere(0.014, { x: -s * (side - 0.05), y: kh * 0.4, z: -0.012, segments: 8 });
    });
  });
  b.at(0, 0.07, z, (c) => {
    c.mat('wood-dark', color).box(mid, 0.5, d - 0.03, { z: 0.01 }).box(mid, 0.03, d, { y: 0.5, bevel: 0.006 }).box(mid, 0.03, d * 0.7, { y: 1.52, z: d * 0.15 }).box(mid, 0.03, d * 0.7, { y: h - 0.1, z: d * 0.15 }).box(mid, h - 0.6, 0.015, { y: 0.53, z: d / 2 - 0.01 });
    fronts(c, mid - 0.01, 0.48, Math.max(2, Math.round(mid / 0.45)), { mat: 'wood-dark', tint: color, y: 0.01, z: -d / 2 + 0.006, handle: 'knob', frame: true });
    c.at(-mid * 0.2, 0, 0, () => goodsRow(c, 'books', mid * 0.55, 0.3, 0.22, seed, 1.55, -0.05));
  });
  doily(b, 0.13, mid * 0.33, 1.621, 0.05);
  b.mat('brass');
  turned(b, [[0.05, 0], [0.02, 0.03], [0.045, 0.1], [0.012, 0.17], [0.03, 0.2]], mid * 0.33, 1.622, 0.05, 12);
}

/** Tall open bookcase filled with books. */
export function bookcase(b: B, o: { w?: number; h?: number; color?: string; seed?: number } = {}): void {
  const { w = 0.9, h = 2, color = WALNUT, seed = 0 } = o, d = 0.3, n = Math.round(h / 0.36), step = (h - 0.08) / n;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', color, w, h, d])) return;
  b.mat('wood-dark', color).box(w - 0.02, 0.06, d - 0.04, { z: 0.01 }).at(0, 0.06, 0, (c) => shell(c, w, h - 0.06, d));
  for (let i = 0; i < n; i++) {
    if (i) b.mat('wood-dark', color).box(w - 0.04, 0.02, d - 0.03, { y: 0.06 + i * step });
    const full = (seed + i * 3) % 4 !== 1;
    b.at(full ? 0 : -w * 0.12, 0, 0, (c) => goodsRow(c, 'books', w * (full ? 1 : 0.7) - 0.06, step - 0.03, 0.22, seed * 7 + i, 0.08 + i * step, -d / 2 + 0.04));
    if (!full) turned(b.mat('iznik'), [[0.03, 0], [0.055, 0.06], [0.02, 0.13], [0.035, 0.17]], w * 0.34, 0.08 + i * step, 0, 12);
  }
}

/** Round pouffe of stitched leather. */
export function pouffe(b: B, o: { color?: string } = {}): void {
  const { color = '#a5672f' } = o;
  b.collideCylinder(0.27, 0.36);
  if (plain(b, ['leather', color, 0.5, 0.36, 0.5])) return;
  b.mat('leather', color);
  turned(b, [[0.2, 0], [0.28, 0.1], [0.285, 0.24], [0.2, 0.35], [0, 0.37]], 0, 0, 0, 16);
  b.tint('#e8d8b8').ring(8, 0.2835, () => b.box(0.005, 0.13, 0.006, { y: 0.105 }));
  b.cylinder(0.06, 0.006, { y: 0.368, segments: 10 });
}

export const LIVING: PropSet = {
  'sofa-carved': { about: 'three-seat sofa with carved walnut frame, 2 m', build: (b, { seed }) => carvedSofa(b, { color: pick(['#7f2d33', '#2f5a54', '#8a6d3b'], seed) }), spots: [-0.57, 0, 0.57].map((x) => seat(x, 0.45, -0.1)), tags: ['living', 'seat'] },
  'armchair-carved': { about: 'armchair of the carved suite, 0.9 m', build: (b, { seed }) => carvedSofa(b, { w: 0.9, color: pick(['#7f2d33', '#2f5a54', '#8a6d3b'], seed) }), spots: [seat(0, 0.45, -0.1)], tags: ['living', 'seat'] },
  'sofa-corner': { about: 'modern corner sofa 2.6 x 2 m', build: (b, { seed }) => cornerSofa(b, { color: pick(['#8b8f8e', '#c9bda6', '#46566a'], seed) }), spots: [seat(0.84, 0.43, 0.5), seat(0.1, 0.43, 0.5), seat(-0.75, 0.43, -0.4, -Math.PI / 2)], tags: ['living', 'seat'] },
  'wing-chair': { about: 'high-backed wing chair', build: (b, { seed }) => wingChair(b, { color: pick(['#4c6a5e', '#a4623a', '#5a5f73'], seed) }), spots: [seat(0, 0.44, -0.05)], tags: ['living', 'seat'] },
  sedir: { about: 'low divan under kilims with hard cushions, 2.4 m', build: (b) => sedir(b), spots: [-0.8, 0, 0.8].map((x) => seat(x, 0.42, -0.08, 0, 'sit-tea')), tags: ['living', 'seat', 'cafe'] },
  pouffe: { about: 'round leather pouffe', build: (b, { seed }) => pouffe(b, { color: pick(['#a5672f', '#6b2f2a', '#c9b48a'], seed) }), spots: [seat(0, 0.37, 0, 0, 'sit-tea')], tags: ['living', 'seat', 'cafe'] },
  'doily-table': { about: 'low table 1 x 0.55 m with lace doily, flowers, sweets and a tea', build: (b) => doilyTable(b), tags: ['living', 'table'] },
  'nesting-tables': { about: 'three side tables that slide under each other', build: (b) => nestingTables(b), tags: ['living', 'table'] },
  'carpet-medallion': { about: 'woven carpet 2.4 x 1.6 m with border and medallion', build: (b, { seed }) => carpet(b, pick([{}, { color: '#24405a', border: '#7f2a26' }, { color: '#2f5a4a', border: '#5a2a22' }], seed)), tags: ['living', 'floor'] },
  'carpet-runner': { about: 'narrow carpet 2.6 x 0.8 m for halls', build: (b, { seed }) => carpet(b, { w: 2.6, d: 0.8, ...pick([{ color: '#7a2622' }, { color: '#2a4a60', border: '#8a3a26' }], seed) }), tags: ['hall', 'floor'] },
  television: { about: 'flat television 1.1 m on feet; node picture glows', build: (b) => television(b), tags: ['living', 'light'] },
  'television-wall': { about: 'flat television 1.4 m for the wall, no feet; node picture glows', build: (b) => television(b, { w: 1.4, foot: false }), tags: ['living', 'cafe', 'light', 'wall'] },
  'television-stand': { about: 'low television cabinet 1.5 x 0.46 m', build: (b) => televisionStand(b), tags: ['living'] },
  'wall-unit': { about: 'wall unit 2.8 x 2.05 m, glass doors as nodes door and door2, drawers, space for a television 1.1 m at y = 0.6', build: (b, { seed }) => wallUnit(b, { seed, color: pick([WALNUT, '#8a5f3a'], seed) }), spots: [stand('counter', -0.6, 'pickup')], tags: ['living', 'storage'] },
  bookcase: { about: 'open bookcase 0.9 x 2 m full of books', build: (b, { seed }) => bookcase(b, { seed, color: pick([WALNUT, '#b08a5c', '#3a2c25'], seed) }), spots: [stand('shelf', -0.5, 'pickup')], tags: ['living', 'office', 'storage'] },
};
