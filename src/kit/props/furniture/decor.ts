/** Lamps, curtains, heating, pictures, plants and small ornaments. */
import type { Vec2 } from '@contracts';
import type { PropSet } from '../types.ts';
import { type B, board, circle, disc, freeName, moving, panel, pick, plain, rod, shape, turned } from './parts.ts';

const WARM = '#ffdca8';
/** Lights of rooms are small: about 2 candela, 4 m. */
const glow = (b: B, y: number, intensity: number, range: number, x = 0, z = 0): void => void b.light([x, y, z], { color: '#ffd09a', intensity, range, when: 'night' });

/** Lampshade that glows, open above and below. */
function shade(b: B, r: number, top: number, h: number, y: number, tint: string, x = 0, z = 0): void {
  b.mat('glass-lit', tint).cylinder(r, h, { x, y, z, top, segments: 18, caps: false });
  b.at({ x, y: y + h, z, rx: Math.PI }, (c) => c.mat('glass-lit', '#ffe2b4').cylinder(top * 0.985, 0.004, { segments: 12 }));
  b.mat('lamp', '#fff0d0').cylinder(r * 0.98, 0.004, { x, y: y + 0.01, z, segments: 14 });
}

/** Standing lamp with fabric shade. */
export function floorLamp(b: B, o: { h?: number; color?: string } = {}): void {
  const { h = 1.6, color = '#f0dcb4' } = o;
  b.collideCylinder(0.15, h);
  glow(b, h - 0.15, 2.4, 4.5);
  if (plain(b, ['paper', color, 0.38, 0.28, 0.38, 0, h - 0.28], ['iron-black', undefined, 0.03, h - 0.28, 0.03])) return;
  b.mat('brass');
  turned(b, [[0.15, 0], [0.15, 0.015], [0.04, 0.03], [0.018, 0.07], [0.012, 0.2], [0.012, h - 0.24]], 0, 0, 0, 14);
  shade(b, 0.21, 0.13, 0.28, h - 0.28, color);
  b.mat('brass').cylinder(0.003, 0.14, { x: 0.06, y: h - 0.42, segments: 4 }).sphere(0.012, { x: 0.06, y: h - 0.44, segments: 6 });
}

/** Lamp for a side table or a desk. */
export function tableLamp(b: B, o: { color?: string; foot?: string } = {}): void {
  const { color = '#f3e2c0', foot = 'iznik' } = o;
  glow(b, 0.36, 1.6, 3.2);
  if (plain(b, ['paper', color, 0.26, 0.42, 0.26])) return;
  b.mat(foot);
  turned(b, [[0.06, 0], [0.05, 0.02], [0.085, 0.1], [0.03, 0.2], [0.015, 0.22], [0.012, 0.3]], 0, 0, 0, 16);
  shade(b, 0.15, 0.09, 0.2, 0.26, color);
}

/** Bent desk lamp, turned to the work. */
export function deskLamp(b: B, o: { color?: string } = {}): void {
  const { color = '#2f5d4f' } = o;
  glow(b, 0.32, 1.2, 2.4, 0, -0.16);
  if (plain(b, ['metal-painted', color, 0.16, 0.42, 0.2])) return;
  b.mat('metal-painted', color).cylinder(0.08, 0.02, { segments: 16 }).mat('chrome');
  rod(b, [[0, 0.02, 0.02], [0, 0.24, 0.12], [0, 0.42, -0.1]], 0.006);
  b.at({ y: 0.42, z: -0.12, rx: 0.5 }, (c) => c.mat('metal-painted', color).cylinder(0.075, 0.11, { y: -0.09, top: 0.03, segments: 14, caps: false }).mat('lamp').sphere(0.035, { y: -0.09, segments: 8 }));
}

/** Pendant lamp; y = 0 is the ceiling, everything hangs below it. */
export function pendantLamp(b: B, o: { drop?: number; color?: string } = {}): void {
  const { drop = 0.7, color = '#e9d3a4' } = o;
  glow(b, -drop - 0.1, 4, 6);
  if (plain(b, ['paper', color, 0.4, 0.2, 0.4, 0, -drop])) return;
  b.mat('black').cylinder(0.045, 0.03, { y: -0.03, segments: 10 }).cylinder(0.005, drop - 0.2, { y: 0.2 - drop, segments: 5 });
  shade(b, 0.24, 0.09, 0.2, -drop, color);
}

/** Chandelier with `arms` candle lamps and glass drops; y = 0 is the ceiling. */
export function chandelier(b: B, o: { arms?: number; r?: number; drop?: number } = {}): void {
  const { arms = 6, r = 0.36, drop = 0.75 } = o;
  glow(b, -drop, 6, 7);
  if (plain(b, ['brass', undefined, r * 1.6, 0.3, r * 1.6, 0, -drop - 0.15])) return;
  b.mat('brass').cylinder(0.05, 0.03, { y: -0.03, segments: 12 }).chain([[0, -0.03, 0], [0, 0.24 - drop, 0]], 0.003, { link: 0.035 });
  turned(b, [[0, -0.2], [0.03, -0.17], [0.015, -0.12], [0.06, -0.06], [0.05, 0], [0.018, 0.05], [0.04, 0.12], [0.012, 0.2], [0.02, 0.25]], 0, -drop, 0, 14);
  b.ring(arms, 0, (c) => {
    c.mat('brass');
    rod(c, [[0, -drop - 0.05, -0.05], [0, -drop - 0.13, -r * 0.45], [0, -drop - 0.09, -r * 0.85], [0, -drop + 0.02, -r]], 0.008, 5);
    c.cylinder(0.02, 0.012, { y: -drop + 0.02, z: -r, top: 0.045, segments: 10 }).mat('white').cylinder(0.011, 0.07, { y: -drop + 0.03, z: -r, segments: 7 }).mat('lamp', '#ffe9c0').cone(0.014, 0.05, { y: -drop + 0.1, z: -r, segments: 6 });
    c.mat('glass', '#eef4f4').cone(0.012, 0.05, { y: -drop - 0.03, z: -r, segments: 5 }).cone(0.012, 0.05, { y: -drop - 0.17, z: -r * 0.45, segments: 5 });
  });
}

/** Lamp of coloured glass mosaic, as in the Grand Bazaar; y = 0 is the ceiling. */
export function mosaicLamp(b: B, o: { drop?: number; r?: number; color?: string; light?: boolean } = {}): void {
  const { drop = 0.6, r = 0.12, color = '#e2543a', light = true } = o;
  if (light) b.light([0, -drop, 0], { color, intensity: 1.4, range: 3, when: 'night' });
  if (plain(b, ['stained-glass', color, r * 2, r * 2, r * 2, 0, -drop - r])) return;
  b.mat('brass').cylinder(0.03, 0.02, { y: -0.02, segments: 8 });
  for (let i = 0; i < 3; i++) { const a = i * 2.094; b.tube([[0, -0.02, 0], [Math.cos(a) * r * 0.7, r * 0.8 - drop, Math.sin(a) * r * 0.7]], 0.002, { segments: 3 }); }
  b.torus(r * 0.62, 0.008, { y: r * 0.78 - drop, segments: 14 }).mat('stained-glass', color).sphere(r, { y: -drop - r, segments: 16 });
  b.mat('brass').cylinder(r * 0.3, 0.015, { y: -drop - r - 0.004, segments: 10 }).cone(0.008, 0.05, { y: -drop - r - 0.05, segments: 5 }).sphere(0.012, { y: -drop - r - 0.066, segments: 6 });
}

/** Curtains beside a window of width w: rail, two bunched curtains and a net between them. Foot at y = 0, back at z = 0. */
export function curtains(b: B, o: { w?: number; h?: number; color?: string; net?: boolean } = {}): void {
  const { w = 1.8, h = 2.4, color = '#8f3b36', net = true } = o;
  if (plain(b, ['fabric', color, w * 0.22, h, 0.08, -w / 2 + w * 0.11, 0, -0.07], ['fabric', color, w * 0.22, h, 0.08, w / 2 - w * 0.11, 0, -0.07])) return;
  b.mat('brass').at({ x: -w / 2 - 0.08, y: h, z: -0.09, rz: -Math.PI / 2 }, (c) => c.cylinder(0.014, w + 0.16, { segments: 8 }).sphere(0.03, { y: -0.03, segments: 8 }).sphere(0.03, { y: w + 0.13, segments: 8 }));
  for (const s of [-1, 1]) b.box(0.02, 0.02, 0.09, { x: s * (w / 2 - 0.02), y: h - 0.01, z: -0.045 });
  // One curtain: a pleated strip, gathered by a tie at two fifths of its height.
  const fold = (cw: number, n: number, tie: number, depth: number, top: number): void => {
    const ys = [0, 0.18, 0.36, 0.42, 0.5, 0.7, 1].map((k) => k * top), wide = [0.92, 0.72, tie, tie, tie + 0.15, 0.9, 1];
    const pos: number[] = [], idx: number[] = [];
    ys.forEach((y, j) => { for (let i = 0; i <= n; i++) pos.push(cw * (i / n) * wide[j]!, y, -0.09 + (i % 2 ? -depth : depth) * (0.6 + 0.4 * wide[j]!)); });
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + n + 1; idx.push(p, q, p + 1, p + 1, q, q + 1, p + 1, q, p, q + 1, q, p + 1); }
    b.mesh(pos, idx, { smooth: true });
  };
  for (const s of [-1, 1]) b.at({ x: s * w / 2, z: s > 0 ? -0.18 : 0, ry: s > 0 ? Math.PI : 0 }, () => { b.mat('fabric', color); fold(w * 0.27, 12, 0.55, 0.025, h - 0.02); b.mat('brass').box(w * 0.15, 0.03, 0.075, { x: w * 0.075, y: h * 0.38, z: -0.09, bevel: 0.01 }); });
  if (!net) return;
  b.mat('glass', '#f4f4f0');
  const n = 26, pos: number[] = [], idx: number[] = [];
  for (const y of [0.03, h - 0.03]) for (let i = 0; i <= n; i++) pos.push(-w * 0.42 + (i * w * 0.84) / n, y, -0.045 + (i % 2 ? 0.012 : -0.012));
  for (let i = 0; i < n; i++) idx.push(i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2);
  b.mesh(pos, idx, { smooth: true });
}

/** Panel radiator with valve and pipes. */
export function panelRadiator(b: B, o: { w?: number } = {}): void {
  const { w = 1 } = o;
  b.collideBox(w, 0.72, 0.12);
  if (plain(b, ['white', '#f1f1ec', w, 0.58, 0.1, 0, 0.14])) return;
  b.mat('white', '#f1f1ec').box(w, 0.56, 0.02, { y: 0.14, z: -0.035, bevel: 0.006 }).box(w, 0.56, 0.02, { y: 0.14, z: 0.035 }).box(w, 0.02, 0.1, { y: 0.69 }).box(0.008, 0.54, 0.09, { x: -w / 2 + 0.004, y: 0.15 }).box(0.008, 0.54, 0.09, { x: w / 2 - 0.004, y: 0.15 });
  for (let i = 0, n = Math.round(w / 0.055); i < n; i++) b.box(0.03, 0.5, 0.008, { x: -w / 2 + (i + 0.5) * (w / n), y: 0.17, z: -0.047, bevel: 0.004, skip: 'k' });
  b.mat('black');
  for (let i = 0, n = Math.round(w / 0.04); i < n; i++) b.box(0.022, 0.001, 0.05, { x: -w / 2 + (i + 0.5) * (w / n), y: 0.7105 });
  b.mat('white').tube([[w / 2 - 0.04, 0, 0.02], [w / 2 - 0.04, 0.15, 0.02]], 0.009, { segments: 6 }).tube([[-w / 2 + 0.04, 0, 0.02], [-w / 2 + 0.04, 0.15, 0.02]], 0.009, { segments: 6 }).cylinder(0.022, 0.06, { x: w / 2 - 0.04, y: 0.06, z: 0.02, segments: 10 });
}

/** Mobile gas heater on wheels: three glowing ceramic plates as node `flame`, gas bottle behind. */
export function gasHeater(b: B): void {
  const w = 0.44, h = 0.74, d = 0.4;
  b.collideBox(w, h, d);
  b.light([0, 0.45, -0.35], { color: '#ff7a3a', intensity: 1.4, range: 2.6, when: 'always' });
  if (plain(b, ['metal-painted', '#6b5a48', w, h, d])) return;
  b.mat('metal-painted', '#7a6652').box(w, h - 0.08, d * 0.45, { y: 0.06, z: -d * 0.27, bevel: 0.012 }).box(w, 0.03, d, { y: 0.05 });
  for (const s of [-1, 1]) b.box(0.012, h * 0.6, d * 0.55, { x: s * (w / 2 - 0.006), y: 0.06, z: d * 0.2 });
  b.mat('metal-painted', '#5a7f8a').cylinder(0.14, 0.42, { y: 0.08, z: 0.09, segments: 14 }).dome(0.14, { y: 0.5, z: 0.09, rise: 0.06, segments: 14 });
  b.mat('black').box(w - 0.06, 0.36, 0.01, { y: 0.24, z: -d / 2 });
  moving(b, 'flame', [0, 0.26, -d / 2 - 0.007], (c) => { for (let i = 0; i < 3; i++) c.mat('led-amber', '#ff5a1e').box(0.115, 0.3, 0.004, { x: -0.125 + i * 0.125 }); });
  b.mat('chrome');
  for (let i = 0; i < 9; i++) b.box(w - 0.05, 0.004, 0.004, { y: 0.25 + i * 0.04, z: -d / 2 - 0.028 });
  for (const s of [-1, 1]) b.box(0.006, 0.36, 0.03, { x: s * (w / 2 - 0.026), y: 0.24, z: -d / 2 - 0.013 });
  for (const x of [-0.17, 0.17]) for (const z of [-0.14, 0.14]) b.mat('black').at({ x, y: 0.025, z, rz: Math.PI / 2 }, (c) => c.cylinder(0.025, 0.02, { y: -0.01, segments: 8 }));
}

/** Enamelled wood stove with pipe to the wall: node `door`, node `flame`, tea on top. `h` = height of the pipe bend. */
export function woodStove(b: B, o: { h?: number; color?: string } = {}): void {
  const { h = 2.2, color = '#6f4b33' } = o, w = 0.5, d = 0.4, f = -d / 2;
  b.collideBox(w, 0.86, d);
  b.light([0, 0.4, -0.4], { color: '#ff8a3c', intensity: 1.8, range: 3, when: 'always' });
  if (plain(b, ['metal-painted', color, w, 0.7, d, 0, 0.14], ['iron-black', undefined, 0.12, h - 0.8, 0.12, 0, 0.84, 0.05])) return;
  b.mat('iron-black').box(0.62, 0.008, 0.6, { z: -0.05 });
  legs3(b, w, d);
  b.mat('metal-painted', color).box(w, 0.2, d, { y: 0.15, bevel: 0.012 }).box(w, 0.12, d, { y: 0.69, bevel: 0.01 });
  for (const s of [-1, 1]) b.box(0.1, 0.35, d, { x: s * (w / 2 - 0.05), y: 0.345 });
  b.box(w - 0.2, 0.35, 0.02, { y: 0.345, z: d / 2 - 0.03 });
  b.mat('iron-black').box(w + 0.06, 0.03, d + 0.06, { y: 0.81, bevel: 0.006 }).box(w - 0.2, 0.01, d - 0.05, { y: 0.35 });
  moving(b, 'flame', [0, 0.36, 0], (c) => {
    for (let i = 0; i < 3; i++) c.mat('bark', '#4a3524').at({ x: -0.08 + i * 0.07, y: 0.025, rx: Math.PI / 2, rz: i * 0.3 }, (k) => k.cylinder(0.026, 0.26, { y: -0.13, segments: 7 }));
    for (let i = 0; i < 7; i++) c.mat('led-amber', i % 2 ? '#ffb347' : '#ff6a1e').cone(0.026, 0.1 + (i % 3) * 0.05, { x: -0.1 + i * 0.033, y: 0.03, z: -0.05 + (i % 2) * 0.07, segments: 5, caps: false });
  });
  moving(b, 'door', [w / 2 - 0.09, 0.35, f - 0.012], (c) => {
    c.mat('iron-black').box(0.32, 0.05, 0.02, { x: -0.16 }).box(0.32, 0.05, 0.02, { x: -0.16, y: 0.29 }).box(0.05, 0.34, 0.02, { x: -0.025 }).box(0.05, 0.34, 0.02, { x: -0.295 }).mat('glass', '#c98a5a').box(0.22, 0.24, 0.004, { x: -0.16, y: 0.05 }).mat('chrome').box(0.02, 0.08, 0.02, { x: -0.3, y: 0.13, z: -0.02 });
  });
  b.mat('chrome').box(0.2, 0.05, 0.012, { y: 0.22, z: f - 0.004 });
  b.mat('iron-black').tube([[0, 0.84, 0.05], [0, h, 0.05], [0, h, d / 2 + 0.04]], 0.06, { segments: 12, elbow: 0.1, collar: 0.068 });
  b.mat('metal-painted', '#b2b7ba');
  turned(b, [[0.09, 0], [0.095, 0.05], [0.07, 0.11], [0, 0.12]], -0.13, 0.842, -0.08, 14);
}
function legs3(b: B, w: number, d: number): void {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.at({ x: x * (w / 2 - 0.05), z: z * (d / 2 - 0.05) }, () => b.cylinder(0.014, 0.15, { top: 0.026, segments: 7 }));
}

/** Blue glass eye against envy, on its cord; back at z = 0, y = 0 is the nail. */
export function evilEye(b: B, o: { r?: number } = {}): void {
  const { r = 0.09 } = o;
  if (plain(b, ['plastic', '#1d3fa5', r * 2, r * 2, 0.02, 0, -r * 2.8, -0.01])) return;
  const y = -r * 1.9, eye = (k: number, tint: string, z: number): void => { b.mat('plastic', tint); disc(b, 0, y, r * k, z, 20); };
  b.mat('plastic', '#16308f').at({ y, rx: -Math.PI / 2 }, (c) => c.cylinder(r, 0.012, { segments: 24 }));
  eye(0.68, '#f4f6f8', -0.0128); eye(0.46, '#4aa3e0', -0.0134); eye(0.24, '#0c1020', -0.014);
  b.mat('gold').tube([[-0.004, y + r * 0.95, -0.006], [0, 0, -0.006], [0.004, y + r * 0.95, -0.006]], 0.0025, { segments: 4 });
  for (let i = 0; i < 3; i++) b.mat('plastic', i === 1 ? '#f4f6f8' : '#1d3fa5').sphere(r * 0.12, { x: (i - 1) * r * 0.5, y: y - r * (i === 1 ? 1.35 : 1.15), z: -0.008, segments: 7 });
}

export type PictureSubject = 'bosphorus' | 'tower' | 'tulips' | 'family' | 'script';
const SUBJECTS: readonly PictureSubject[] = ['bosphorus', 'tower', 'tulips', 'family', 'script'];

/** Framed picture; back at z = 0, lower edge at y = 0. */
export function framedPicture(b: B, o: { w?: number; h?: number; subject?: PictureSubject; frame?: string } = {}): void {
  const { subject = 'bosphorus', w = subject === 'family' || subject === 'tulips' ? 0.4 : 0.7, h = 0.5, frame = '#b98a3e' } = o;
  if (plain(b, ['paper', '#8fb1bd', w, h, 0.03, 0, 0, -0.015])) return;
  b.mat('wood-dark', frame);
  const k = 0.045;
  b.box(w, k, 0.03, { z: -0.015, bevel: 0.008 }).box(w, k, 0.03, { y: h - k, z: -0.015, bevel: 0.008 }).box(k, h, 0.03, { x: -w / 2 + k / 2, z: -0.015, bevel: 0.008 }).box(k, h, 0.03, { x: w / 2 - k / 2, z: -0.015, bevel: 0.008 });
  const W = w - 2 * k, H = h - 2 * k;
  b.at(0, k, -0.008, (c) => {
    let z = 0;
    const paint = (tint: string, pts: readonly Vec2[]): void => { c.mat('paper', tint); shape(c, pts.map(([u, v]): Vec2 => [u * W, v * H]), z); z -= 0.0004; };
    const rect = (tint: string, u: number, v: number, du: number, dv: number): void => paint(tint, [[u, v], [u + du, v], [u + du, v + dv], [u, v + dv]]);
    const round = (tint: string, u: number, v: number, r: number, n = 14): void => paint(tint, Array.from({ length: n }, (_, i): Vec2 => [u + (r * Math.cos((i / n) * 6.2832) * H) / W, v + r * Math.sin((i / n) * 6.2832)]));
    rect(subject === 'script' ? '#1c3b34' : subject === 'tulips' ? '#efe6d0' : '#bcd3dc', -0.5, 0, 1, 1);
    if (subject === 'bosphorus') {
      rect('#f0d9b4', -0.5, 0.5, 1, 0.14);
      paint('#7f9a86', [[-0.5, 0.42], [0.5, 0.42], [0.5, 0.56], [0.2, 0.64], [-0.1, 0.55], [-0.3, 0.62], [-0.5, 0.54]]);
      rect('#4f8398', -0.5, 0, 1, 0.44);
      round('#c9bfa8', 0.18, 0.62, 0.09); rect('#c9bfa8', 0.09, 0.5, 0.18, 0.12); rect('#d9d0ba', 0.05, 0.5, 0.012, 0.34); rect('#d9d0ba', 0.29, 0.5, 0.012, 0.34);
      paint('#f4f1ea', [[-0.36, 0.2], [-0.06, 0.2], [-0.02, 0.27], [-0.4, 0.27]]); rect('#f4f1ea', -0.32, 0.27, 0.2, 0.05); rect('#d9a13a', -0.24, 0.32, 0.03, 0.08);
      rect('#7fb0c0', -0.45, 0.1, 0.3, 0.012); rect('#7fb0c0', 0.1, 0.16, 0.3, 0.012);
    } else if (subject === 'tower') {
      rect('#a9563f', -0.5, 0, 0.34, 0.36); rect('#c9a36a', -0.16, 0, 0.3, 0.28); rect('#8f6a55', 0.14, 0, 0.36, 0.4);
      rect('#cbbda0', -0.1, 0.2, 0.17, 0.44); rect('#b9a988', -0.115, 0.6, 0.2, 0.07); paint('#6a757c', [[-0.12, 0.67], [0.09, 0.67], [-0.015, 0.93]]);
      for (let i = 0; i < 6; i++) rect('#4a4640', -0.45 + i * 0.15, 0.12 + (i % 2) * 0.08, 0.035, 0.07);
    } else if (subject === 'tulips') {
      for (let i = 0; i < 3; i++) { const u = -0.26 + i * 0.26, v = 0.6 + (i % 2) * 0.12; rect('#4c7a4a', u - 0.01, 0.1, 0.02, v - 0.1); paint('#4c7a4a', [[u, 0.12], [u + 0.13, 0.45], [u + 0.02, 0.3]]); paint(i % 2 ? '#2f5f9f' : '#b8342c', [[u - 0.09, v], [u, v - 0.06], [u + 0.09, v], [u + 0.1, v + 0.2], [u + 0.04, v + 0.1], [u, v + 0.24], [u - 0.04, v + 0.1], [u - 0.1, v + 0.2]]); }
    } else if (subject === 'family') {
      rect('#d9cbb0', -0.5, 0, 1, 1);
      for (const [u, v, r, coat, hair] of [[-0.2, 0.66, 0.1, '#2f3a4a', '#2a211c'], [0.2, 0.6, 0.095, '#8f3b46', '#4a3222'], [0, 0.36, 0.075, '#d8a83a', '#3a2a20']] as const) { paint(coat, [[u - 0.2, v - 0.55 < 0 ? 0 : v - 0.55], [u + 0.2, v - 0.55 < 0 ? 0 : v - 0.55], [u + 0.17, v - 0.12], [u - 0.17, v - 0.12]]); round(hair, u, v + 0.03, r * 1.12); round('#e0b090', u, v - 0.01, r * 0.88); }
    } else {
      // Gold brush strokes that suggest a line of calligraphy.
      for (const [u, v, r] of [[-0.25, 0.42, 0.2], [0.05, 0.4, 0.17], [0.28, 0.46, 0.15]] as const) { round('#d9b04a', u, v, r, 16); round('#1c3b34', u + 0.01, v + 0.05, r * 0.82, 16); rect('#d9b04a', u + 0.09, v - 0.04, 0.02, 0.4); }
      round('#d9b04a', -0.1, 0.78, 0.03, 4); round('#d9b04a', 0.2, 0.22, 0.03, 4);
    }
  });
}

/** Several small frames together, as above a sofa. */
export function pictureGroup(b: B): void {
  if (plain(b, ['paper', '#c9bfa8', 1.2, 0.8, 0.02, 0, 0, -0.01])) return;
  const all: ReadonlyArray<readonly [number, number, number, number, PictureSubject, string]> = [[-0.4, 0.05, 0.42, 0.32, 'tower', '#2a2320'], [-0.36, 0.42, 0.3, 0.38, 'tulips', '#b98a3e'], [0.06, 0.2, 0.46, 0.4, 'bosphorus', '#6b4429'], [0.44, 0.1, 0.26, 0.34, 'family', '#e8e2d2'], [0.43, 0.5, 0.3, 0.24, 'script', '#b98a3e']];
  for (const [x, y, w, h, subject, frame] of all) b.at(x, y, 0, (c) => framedPicture(c, { w, h, subject, frame }));
}

/** Wall clock with pendulum, or a plain round one; hands are the nodes `hour` and `minute`. Back at z = 0. */
export function wallClock(b: B, o: { pendulum?: boolean } = {}): void {
  const { pendulum = false } = o, r = 0.13, y = pendulum ? 0.52 : r + 0.02;
  if (plain(b, ['wood-dark', undefined, 0.3, pendulum ? 0.75 : 0.3, 0.06, 0, 0, -0.03])) return;
  if (pendulum) {
    b.mat('wood-dark', '#5c3524').box(0.32, 0.6, 0.1, { y: 0.08, z: -0.05, bevel: 0.008 }).box(0.36, 0.05, 0.13, { y: 0.66, z: -0.065, bevel: 0.01 }).box(0.36, 0.04, 0.13, { y: 0.05, z: -0.065, bevel: 0.01 }).roof('gable', 0.3, 0.1, 0.09, { y: 0.71, z: -0.055, overhang: 0.02, thickness: 0.015 });
    b.mat('black').box(0.22, 0.24, 0.002, { y: 0.11, z: -0.1012 }).mat('brass').box(0.006, 0.2, 0.004, { y: 0.17, z: -0.104 }).at({ y: 0.17, z: -0.103, rx: -Math.PI / 2 }, (c) => c.cylinder(0.035, 0.006, { segments: 14 }));
  } else b.mat('wood-dark', '#3a2c25').at({ y, rx: -Math.PI / 2 }, (c) => c.cylinder(r + 0.02, 0.035, { segments: 24 }));
  const z = pendulum ? -0.101 : -0.036;
  b.mat('white', '#f6f1e2');
  disc(b, 0, y, r, z - 0.001, 24);
  b.mat('black');
  for (let i = 0; i < 12; i++) b.at({ y, z: z - 0.002, rz: (i * Math.PI) / 6 }, (c) => panel(c, i % 3 ? 0.005 : 0.01, 0.02, 0, r * 0.8, 0));
  for (const [name, len, bar, turn] of [['hour', 0.55, 0.012, 1.2], ['minute', 0.78, 0.007, -1.05]] as const) b.at({ y, z: z - 0.005, rz: turn }, () => b.node(freeName(b, name), [0, 0, 0], (c) => c.mat('black').box(bar, r * len, 0.002)));
}

/** House plant in a pot: rubber tree, sword plant or a hanging ivy bush. */
export function housePlant(b: B, o: { kind?: 'rubber' | 'sword' | 'fern'; h?: number; pot?: string } = {}): void {
  const { kind = 'rubber', h = kind === 'rubber' ? 1.4 : kind === 'sword' ? 0.8 : 0.6, pot = '#a5583a' } = o, r = 0.09 + h * 0.06, ph = r * 1.5;
  if (h > 0.7) b.collideCylinder(r, h);
  if (plain(b, ['leaves', '#4c7440', r * 3, h - ph, r * 3, 0, ph], ['plaster', pot, r * 1.8, ph, r * 1.8])) return;
  b.mat('plaster', pot);
  turned(b, [[r * 0.72, 0], [r, ph * 0.85], [r * 1.12, ph * 0.86], [r * 1.12, ph], [r * 0.95, ph]], 0, 0, 0, 16);
  b.mat('dirt', '#4a3828').cylinder(r * 0.95, 0.01, { y: ph * 0.88, segments: 12 });
  const leaf = (len: number, w: number, bend: number): void => { b.quad([0, 0, 0], [-w / 2, len * 0.45, -bend * 0.35], [0, len, -bend], [w / 2, len * 0.45, -bend * 0.35]).quad([w / 2, len * 0.45, -bend * 0.35], [0, len, -bend], [-w / 2, len * 0.45, -bend * 0.35], [0, 0, 0]); };
  if (kind === 'sword') {
    for (let i = 0; i < 13; i++) b.mat('plastic', i % 3 ? '#4f7345' : '#8a9a55').at({ x: Math.cos(i * 2.4) * r * 0.5, y: ph * 0.85, z: Math.sin(i * 2.4) * r * 0.5, ry: i * 2.4 }, () => leaf((h - ph) * (0.7 + (i % 4) * 0.1), 0.06, 0.06 + (i % 3) * 0.03));
  } else if (kind === 'fern') {
    for (let i = 0; i < 26; i++) b.mat('plastic', pick(['#5c8a45', '#4a7a3c', '#6f9a4f'], i)).at({ y: ph * 0.9, ry: i * 2.4 }, () => b.at({ rx: -0.25 - (i % 5) * 0.2 }, () => leaf((h - ph) * (0.7 + (i % 3) * 0.2), 0.07, 0.14)));
  } else {
    b.mat('bark', '#6f5a40');
    rod(b, [[0, ph * 0.8, 0], [0.02, h * 0.5, 0.01], [-0.02, h * 0.95, 0]], 0.012, 5);
    for (let i = 0; i < 20; i++) { const k = i / 19; b.mat('plastic', pick(['#3f6b3a', '#4c7a44', '#35592f'], i)).at({ y: ph + 0.12 + k * (h - ph - 0.22), ry: i * 2.4 }, () => b.at({ rx: -1.15 + k * 0.8 }, () => leaf(0.3 - k * 0.07, 0.15, 0.05))); }
  }
}

/** Little things for a shelf: camel, brass coffee pot, sea shell, small mosque under glass. */
export function ornaments(b: B): void {
  if (plain(b, ['brass', undefined, 0.5, 0.15, 0.1])) return;
  b.mat('brass');
  turned(b, [[0.035, 0], [0.045, 0.03], [0.02, 0.09], [0.026, 0.11]], -0.2, 0, 0, 12);
  b.tube([[-0.2, 0.09, -0.02], [-0.2, 0.13, -0.14]], 0.004, { segments: 5 });
  b.mat('wood-light', '#a9763f').at({ x: -0.05 }, (c) => {
    c.box(0.09, 0.045, 0.035, { y: 0.06, round: 0.015 }).sphere(0.02, { x: -0.012, y: 0.09, segments: 7 }).at({ x: 0.045, y: 0.08, rz: -0.6 }, () => c.box(0.014, 0.05, 0.014)).box(0.032, 0.014, 0.014, { x: 0.082, y: 0.118 });
    for (const x of [-0.035, 0.03]) for (const z of [-0.01, 0.01]) c.box(0.008, 0.062, 0.008, { x, z });
  });
  b.mat('wood-dark').cylinder(0.06, 0.02, { x: 0.13, segments: 16 }).mat('white', '#e8e2d2').box(0.05, 0.025, 0.05, { x: 0.13, y: 0.02 }).dome(0.022, { x: 0.13, y: 0.045, segments: 10 });
  for (const s of [-1, 1]) b.cylinder(0.003, 0.075, { x: 0.13 + s * 0.032, y: 0.02, segments: 5 });
  b.mat('glass', '#eef4f4').dome(0.052, { x: 0.13, y: 0.02, rise: 0.09, segments: 14 });
  b.mat('food', '#e2c3a4').at({ x: 0.24, y: 0.03, rz: 1.2 }, (c) => c.cone(0.03, 0.07, { y: -0.03, segments: 9 }));
}

/** Old wall telephone or a table telephone with a dial. */
export function dialTelephone(b: B, o: { color?: string } = {}): void {
  const { color = '#8f2a26' } = o;
  if (plain(b, ['plastic', color, 0.2, 0.12, 0.2])) return;
  b.mat('plastic', color).box(0.19, 0.075, 0.2, { taper: [0.75, 0.55], bevel: 0.012 }).box(0.05, 0.03, 0.05, { x: -0.05, y: 0.07, z: 0.02 }).box(0.05, 0.03, 0.05, { x: 0.05, y: 0.07, z: 0.02 });
  b.box(0.2, 0.025, 0.03, { y: 0.1, z: 0.02, bevel: 0.01 }).box(0.05, 0.035, 0.045, { x: -0.09, y: 0.082, z: 0.02, bevel: 0.012 }).box(0.05, 0.035, 0.045, { x: 0.09, y: 0.082, z: 0.02, bevel: 0.012 });
  b.at({ y: 0.037, z: -0.082, rx: -0.95 }, (c) => { c.mat('white').cylinder(0.042, 0.004, { segments: 16 }).mat('chrome').cylinder(0.014, 0.008, { segments: 10 }); c.mat('black').ring(10, 0.032, () => c.cylinder(0.0055, 0.0055, { segments: 6 }), { start: 0.5, sweep: 5 }); });
}

/** Old valve radio with glowing dial. */
export function oldRadio(b: B): void {
  if (plain(b, ['wood-dark', undefined, 0.46, 0.28, 0.22])) return;
  b.mat('wood-dark', '#7a4a2a').box(0.46, 0.28, 0.21, { y: 0.01, round: 0.035 }).mat('fabric', '#cbb98c').box(0.38, 0.13, 0.004, { y: 0.125, z: -0.106 });
  b.mat('brass').box(0.4, 0.006, 0.008, { y: 0.115, z: -0.107 });
  moving(b, 'light', [0, 0.06, -0.107], (c) => c.mat('led-amber', '#ffcf7a').box(0.2, 0.045, 0.003));
  for (const s of [-1, 1]) b.at({ x: s * 0.16, y: 0.08, z: -0.104, rx: -Math.PI / 2 }, (c) => c.mat('wood-light').cylinder(0.026, 0.022, { segments: 12 }));
  b.mat('black').box(0.4, 0.01, 0.16);
}

/** Vase on the floor with dried branches. */
export function floorVase(b: B): void {
  b.collideCylinder(0.15, 0.6);
  if (plain(b, ['iznik', undefined, 0.3, 0.6, 0.3])) return;
  b.mat('iznik');
  turned(b, [[0.09, 0], [0.16, 0.18], [0.14, 0.36], [0.06, 0.5], [0.085, 0.6], [0.07, 0.6]], 0, 0, 0, 20);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.1 + (i % 3) * 0.06, top = 1.05 + (i % 4) * 0.08;
    b.mat('bark', '#8a7350').tube([[0, 0.5, 0], [Math.cos(a) * r * 0.5, 0.8, Math.sin(a) * r * 0.5], [Math.cos(a) * r, top, Math.sin(a) * r]], 0.004, { segments: 4 }).mat('fabric', pick(['#e8dcc0', '#d9b98a'], i)).sphere(0.022, { x: Math.cos(a) * r, y: top - 0.02, z: Math.sin(a) * r, segments: 6, squash: 2.6 });
  }
}

/** Shelf board for a corner or a wall with ornaments; hang it at 1.4 m, back at z = 0. */
export function ornamentShelf(b: B): void {
  if (plain(b, ['wood-dark', undefined, 0.7, 0.03, 0.16, 0, 0, -0.08])) return;
  b.mat('wood-dark');
  board(b, 0.7, 0.022, 0.16, 0, 0, -0.08);
  for (const s of [-1, 1]) b.box(0.016, 0.09, 0.12, { x: s * 0.28, y: -0.09, z: -0.06, taper: [1, 1] });
  b.at(-0.04, 0.022, -0.08, ornaments);
}

/** Paper globe lamp for children's rooms and cafes. */
export function globeLamp(b: B, o: { r?: number; drop?: number; color?: string } = {}): void {
  const { r = 0.22, drop = 0.7, color = '#fff0d4' } = o;
  glow(b, -drop, 3, 5);
  if (plain(b, ['paper', color, r * 2, r * 2, r * 2, 0, -drop - r])) return;
  b.mat('black').cylinder(0.035, 0.025, { y: -0.025, segments: 8 }).cylinder(0.004, drop - r, { y: r - drop, segments: 4 });
  b.mat('glass-lit', color).sphere(r, { y: -drop - r, segments: 16 }).mat('paper', '#d8c8a4');
  for (const k of [-0.5, 0, 0.5]) b.tube(circle(r * Math.sqrt(1 - k * k) * 1.002, 14, -drop + k * r), 0.002, { segments: 3, closed: true });
}

export const DECOR: PropSet = {
  'floor-lamp': { about: 'standing lamp 1.6 m with fabric shade', build: (b, { seed }) => floorLamp(b, { color: pick(['#f0dcb4', '#d8a070', '#e8e4d4'], seed) }), breaksAt: 1, mass: 6, tags: ['living', 'light'] },
  'table-lamp': { about: 'table lamp with İznik foot', build: (b, { seed }) => tableLamp(b, { foot: pick(['iznik', 'brass', 'marble'], seed) }), tags: ['living', 'light', 'small'] },
  'desk-lamp': { about: 'bent desk lamp', build: (b, { seed }) => deskLamp(b, { color: pick(['#2f5d4f', '#26292c', '#b8322a'], seed) }), tags: ['office', 'light', 'small'] },
  'pendant-lamp': { about: 'pendant lamp, y = 0 is the ceiling, hangs 0.7 m', build: (b, { seed }) => pendantLamp(b, { color: pick(['#e9d3a4', '#d98a5a', '#e8e8dc'], seed) }), tags: ['living', 'light', 'ceiling'] },
  'globe-lamp': { about: 'paper globe lamp, y = 0 is the ceiling', build: (b) => globeLamp(b), tags: ['living', 'light', 'ceiling'] },
  chandelier: { about: 'brass chandelier with six lamps, y = 0 is the ceiling', build: (b) => chandelier(b), tags: ['living', 'light', 'ceiling'] },
  'mosaic-lamp': { about: 'hanging lamp of coloured glass mosaic, y = 0 is the ceiling', build: (b, { seed }) => mosaicLamp(b, { color: pick(['#e2543a', '#3a8fd8', '#e8a83a', '#3aa87a', '#a050c0'], seed) }), tags: ['living', 'shop', 'light', 'ceiling'] },
  curtains: { about: 'curtain rail, two tied curtains and a net, 1.8 x 2.4 m, back at z = 0', build: (b, { seed }) => curtains(b, { color: pick(['#8f3b36', '#b8a27a', '#3f5f6a'], seed) }), tags: ['living', 'wall'] },
  radiator: { about: 'white panel radiator 1 m', build: (b) => panelRadiator(b), tags: ['living', 'heat'] },
  'gas-heater': { about: 'mobile gas heater, glowing node flame', build: (b) => gasHeater(b), tags: ['living', 'heat', 'light'] },
  'wood-stove': { about: 'enamelled wood stove with pipe 2.2 m, nodes door and flame', build: (b, { seed }) => woodStove(b, { color: pick(['#6f4b33', '#7a8a86', '#3f4a3c'], seed) }), tags: ['living', 'heat', 'light', 'fire'] },
  'evil-eye': { about: 'blue glass eye on a cord; y = 0 is the nail, back at z = 0', build: (b) => evilEye(b), tags: ['wall', 'small'] },
  'framed-picture': { about: 'framed picture; the seed chooses Bosphorus, tower, tulips, family or calligraphy', build: (b, { seed }) => framedPicture(b, { subject: pick(SUBJECTS, seed), frame: pick(['#b98a3e', '#5c3d28', '#2a2320'], seed) }), tags: ['wall'] },
  'picture-group': { about: 'five small frames together, 1.2 x 0.8 m', build: (b) => pictureGroup(b), tags: ['living', 'wall'] },
  'wall-clock': { about: 'round wall clock, nodes hour and minute', build: (b) => wallClock(b), tags: ['wall'] },
  'pendulum-clock': { about: 'old clock with pendulum 0.8 m, nodes hour and minute', build: (b) => wallClock(b, { pendulum: true }), tags: ['living', 'wall'] },
  'house-plant': { about: 'rubber tree in a pot, 1.4 m', build: (b, { seed }) => housePlant(b, { pot: pick(['#a5583a', '#e8e4d8', '#3f5a6a'], seed) }), tags: ['living', 'office', 'plant'] },
  'sword-plant': { about: 'sword plant in a pot, 0.8 m', build: (b, { seed }) => housePlant(b, { kind: 'sword', pot: pick(['#e8e4d8', '#a5583a'], seed) }), tags: ['living', 'office', 'plant'] },
  fern: { about: 'fern in a pot, 0.6 m', build: (b) => housePlant(b, { kind: 'fern' }), tags: ['living', 'plant'] },
  ornaments: { about: 'coffee pot, camel, mosque under glass and a shell for a shelf', build: (b) => ornaments(b), tags: ['small'] },
  'ornament-shelf': { about: 'wall shelf 0.7 m with ornaments, back at z = 0', build: (b) => ornamentShelf(b), tags: ['wall'] },
  'dial-telephone': { about: 'old telephone with a dial', build: (b, { seed }) => dialTelephone(b, { color: pick(['#8f2a26', '#2b2d2f', '#d8cdb0'], seed) }), tags: ['small'] },
  'old-radio': { about: 'wooden valve radio, node light', build: (b) => oldRadio(b), tags: ['small', 'light'] },
  'floor-vase': { about: 'tall İznik vase with dried branches', build: (b) => floorVase(b), tags: ['living'] },
};
