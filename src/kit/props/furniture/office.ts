/** Offices, police station, hotel desk. */
import type { PropSet } from '../types.ts';
import { goodsRow } from './goods.ts';
import { type B, behind, board, flat, fronts, handle, legs, moving, panel, pick, plain, rod, seat, shell, stand, turned } from './parts.ts';

const GREY = '#8d9397';

/** Screen with keyboard and mouse; the glowing image is the node `picture`. The user sits at -Z. */
export function computer(b: B, o: { screens?: 1 | 2; old?: boolean } = {}): void {
  const { screens = 1, old = false } = o;
  if (plain(b, ['black', undefined, 0.52 * screens, 0.42, 0.1])) return;
  for (let i = 0; i < screens; i++) b.at({ x: (i - (screens - 1) / 2) * 0.55, z: 0.06, ry: screens > 1 ? (i ? 0.16 : -0.16) : 0 }, (c) => {
    if (old) c.mat('plastic', '#d8d0bc').box(0.4, 0.34, 0.1, { y: 0.06, bevel: 0.012 }).box(0.32, 0.28, 0.28, { y: 0.08, z: 0.18, taper: 0.8 }).cylinder(0.12, 0.06, { z: 0.08, segments: 12 });
    else c.mat('black').box(0.52, 0.31, 0.02, { y: 0.12, bevel: 0.004 }).box(0.05, 0.16, 0.02, { z: 0.022 }).box(0.22, 0.012, 0.17, { z: 0.03, bevel: 0.004 });
    const w = old ? 0.32 : 0.5, h = old ? 0.24 : 0.28, z = old ? -0.0512 : -0.0112;
    moving(c, 'picture', [0, old ? 0.11 : 0.135, z], (k) => {
      const at = (tint: string, pw: number, ph: number, x: number, y: number, dz: number): void => { k.mat('led-white', tint); panel(k, pw, ph, x, y, dz); };
      at('#dce8f0', w, h, 0, 0, 0); at('#2f5f8f', w, h * 0.09, 0, h * 0.91, -0.0004); at('#b8ccd8', w * 0.2, h * 0.88, w * 0.39, h * 0.01, -0.0004);
      for (let r = 0; r < 7; r++) at(r % 3 ? '#8fa4b4' : '#5f7a90', w * (0.3 + ((r * 7) % 4) * 0.1), h * 0.035, w * 0.03 + ((r * 7) % 4) * -w * 0.02, h * (0.78 - r * 0.1), -0.0006);
      at('#e8a83a', w * 0.12, h * 0.2, -w * 0.38, h * 0.1, -0.0006);
    });
  });
  b.mat('plastic', old ? '#d8d0bc' : '#26282c').box(0.42, 0.018, 0.14, { z: -0.2, bevel: 0.005 }).mat('plastic', old ? '#f0ead8' : '#4a4e54');
  for (let r = 0; r < 4; r++) b.box(0.38, 0.004, 0.02, { y: 0.018, z: -0.245 + r * 0.029 });
  b.mat('plastic', old ? '#d8d0bc' : '#26282c').box(0.055, 0.025, 0.09, { x: -0.29, z: -0.2, bevel: 0.012 });
}

/** Office desk with drawers, computer, papers, telephone and pen pot; the worker sits at -Z. */
export function officeDesk(b: B, o: { w?: number; d?: number; color?: string; wood?: boolean; seed?: number } = {}): void {
  const { w = 1.5, d = 0.75, wood = false, color = wood ? '#5c3a26' : '#d8d2c4', seed = 0 } = o, h = 0.74, mat = wood ? 'wood-dark' : 'wood-light';
  b.collideBox(w, h, d);
  if (plain(b, [mat, color, w, 0.04, d, 0, h - 0.04], [mat, color, 0.42, h - 0.04, d - 0.06, w / 2 - 0.24], [mat, color, w - 0.1, 0.4, 0.03, 0, 0.3, d / 2 - 0.05])) return;
  b.mat(mat, color);
  board(b, w, 0.032, d, 0, h - 0.032, 0, 0.006);
  b.box(w - 0.08, 0.42, 0.02, { y: 0.29, z: d / 2 - 0.05 });
  if (wood) { b.box(0.44, h - 0.09, d - 0.08, { x: w / 2 - 0.25, y: 0.05 }).box(0.44, h - 0.09, d - 0.08, { x: 0.25 - w / 2, y: 0.05 }).mat('leather', '#3a4a3a'); flat(b, w - 0.4, d - 0.3, 0, h + 0.001, -0.06); }
  else { b.box(0.42, h - 0.09, d - 0.08, { x: w / 2 - 0.24, y: 0.05 }).mat('metal-painted', GREY).box(0.05, h - 0.04, 0.05, { x: 0.05 - w / 2, z: -d / 2 + 0.06 }).box(0.05, h - 0.04, 0.05, { x: 0.05 - w / 2, z: d / 2 - 0.06 }); }
  for (const x of wood ? [w / 2 - 0.25, 0.25 - w / 2] : [w / 2 - 0.24]) b.at(x, 0, 0, () => fronts(b, 0.41, h - 0.12, 1, { mat, tint: color, y: 0.06, z: -d / 2 + 0.018, rows: 3, handle: wood ? 'knob' : 'bar' }));
  b.at(0, h, 0.1, (c) => computer(c, { old: wood }));
  b.mat('paper', '#f4f1e8');
  for (let i = 0; i < 4; i++) b.box(0.21, 0.004, 0.297, { x: w / 2 - 0.2, y: h + i * 0.004, z: 0.08, ry: 0.06 * ((i * 5 + seed) % 4) - 0.1 });
  b.mat('paper', pick(['#d8a83a', '#5f8fae', '#b8574a'], seed)).box(0.23, 0.02, 0.31, { x: w / 2 - 0.2, y: h + 0.016, z: 0.08, ry: 0.12 });
  b.mat('metal-painted', '#3b4045').cylinder(0.035, 0.09, { x: -w / 2 + 0.32, y: h, z: 0.24, segments: 10 });
  for (let i = 0; i < 4; i++) b.mat('plastic', pick(['#c8302a', '#2f5fb0', '#26282c', '#e8b83a'], i)).at({ x: -w / 2 + 0.32, y: h + 0.02, z: 0.24, rz: 0.2 - i * 0.13, rx: 0.1 }, (c) => c.box(0.008, 0.14, 0.008, { x: (i - 1.5) * 0.01 }));
  b.mat('plastic', '#33373c').box(0.17, 0.05, 0.19, { x: -w / 2 + 0.17, y: h, z: 0.1, taper: [1, 0.7], bevel: 0.008 }).box(0.05, 0.03, 0.2, { x: -w / 2 + 0.12, y: h + 0.045, z: 0.1, bevel: 0.012 });
  b.mat('white', '#f4f1ea').cylinder(0.036, 0.085, { x: w * 0.23, y: h, z: -0.2, segments: 12 });
}

/** Office chair on five castors; it turns as the node `chair`. */
export function officeChair(b: B, o: { color?: string; tall?: boolean } = {}): void {
  const { color = '#2b2f36', tall = false } = o, bh = tall ? 0.72 : 0.5;
  b.collideCylinder(0.27, 0.5);
  if (plain(b, ['fabric', color, 0.48, 0.1, 0.48, 0, 0.42], ['fabric', color, 0.44, bh, 0.08, 0, 0.55, 0.22], ['black', undefined, 0.4, 0.06, 0.4])) return;
  b.mat('black').ring(5, 0, (c) => c.at({ rx: 0.12, y: 0.09 }, () => c.box(0.045, 0.03, 0.3, { z: -0.14, bevel: 0.006 })).cylinder(0.028, 0.04, { y: 0.012, z: -0.28, segments: 8 }));
  b.cylinder(0.035, 0.12, { y: 0.09, segments: 10 }).mat('chrome').cylinder(0.02, 0.22, { y: 0.2, segments: 8 });
  moving(b, 'chair', [0, 0.41, 0], (c) => {
    c.mat('black').box(0.24, 0.03, 0.26).mat(tall ? 'leather' : 'fabric', color).box(0.48, 0.09, 0.48, { y: 0.02, round: 0.04 }).at({ y: 0.16, z: 0.24, rx: 0.12 }, () => c.box(0.45, bh, 0.09, { round: 0.04 }));
    c.mat('black').box(0.06, 0.26, 0.02, { y: 0.02, z: 0.27 });
    for (const s of [-1, 1]) { rod(c, [[s * 0.2, 0.02, 0.05], [s * 0.28, 0.06, 0.05], [s * 0.28, 0.24, 0.05]], 0.013); c.box(0.06, 0.028, 0.25, { x: s * 0.28, y: 0.24, bevel: 0.01 }); }
  });
}

/** Steel cabinet for files with four drawers; the second from above is the node `drawer`. */
export function filingCabinet(b: B, o: { color?: string } = {}): void {
  const { color = '#9aa39c' } = o, w = 0.46, h = 1.32, d = 0.6;
  b.collideBox(w, h, d);
  if (plain(b, ['metal-painted', color, w, h, d])) return;
  b.mat('metal-painted', color).at({ y: 0.02 }, (c) => { shell(c, w, h - 0.02, d, 0.012); }).mat('black').box(w - 0.04, 0.02, d - 0.04).box(w - 0.024, h - 0.06, 0.004, { y: 0.03, z: -d / 2 + 0.05 });
  for (let i = 0; i < 4; i++) {
    const y = 0.035 + i * 0.32;
    const face = (c: B): void => { c.mat('metal-painted', color).box(w - 0.028, 0.31, 0.02, { z: 0.01, bevel: 0.004 }).mat('paper').box(0.09, 0.045, 0.002, { y: 0.22, z: -0.001 }); handle(c, 0.12, 0, 0.17, 0); };
    if (i !== 2) { b.at(0, y, -d / 2, face); continue; }
    moving(b, 'drawer', [0, y, -d / 2], (c) => { face(c); c.mat('metal-painted', color).box(w - 0.05, 0.008, 0.52, { y: 0.01, z: 0.28 }); for (let k = 0; k < 14; k++) c.mat('paper', pick(['#d8b06a', '#c89a50', '#7fa0b0'], k)).box(w - 0.08, 0.22 + (k % 3) * 0.012, 0.012, { y: 0.02, z: 0.06 + k * 0.034 }); });
  }
}

/** Large copying machine with paper trays, lit panel, lid as node `lid`. */
export function copier(b: B): void {
  b.collideBox(0.62, 1.1, 0.62);
  if (plain(b, ['white', '#e4e6e4', 0.6, 1.05, 0.6])) return;
  b.mat('white', '#e4e6e4').box(0.6, 0.72, 0.58, { y: 0.04, bevel: 0.01 }).box(0.18, 0.2, 0.58, { x: 0.21, y: 0.76, bevel: 0.006 }).box(0.6, 0.11, 0.58, { y: 0.93, bevel: 0.01 }).mat('black').box(0.42, 0.17, 0.5, { x: -0.09, y: 0.765 }).mat('metal-painted', '#5a6268');
  for (let i = 0; i < 4; i++) { b.box(0.56, 0.006, 0.004, { y: 0.09 + i * 0.16, z: -0.291 }); b.box(0.16, 0.02, 0.006, { y: 0.17 + i * 0.16, z: -0.291 }); }
  b.mat('glass-dark'); flat(b, 0.42, 0.34, -0.04, 1.0415, 0.02);
  b.mat('paper').box(0.21, 0.012, 0.28, { x: -0.1, y: 0.83, z: -0.05 });
  b.at({ x: 0.17, y: 1.0, z: -0.32, rx: 0.9 }, (c) => { c.mat('plastic', '#3b4045').box(0.24, 0.02, 0.13, { bevel: 0.005 }); });
  b.at({ x: 0.17, y: 1.025, z: -0.33, rx: -0.55 }, (c) => { c.mat('led-blue', '#a8c8e8'); flat(c, 0.15, 0.09, 0, 0.008, 0); });
  moving(b, 'lid', [0, 1.042, 0.26], (c) => c.mat('white', '#f1f2f0').box(0.58, 0.07, 0.5, { z: -0.24, bevel: 0.012 }));
}

/** Meeting table with eight places, papers and water. */
export function meetingTable(b: B, o: { w?: number; d?: number } = {}): void {
  const { w = 2.6, d = 1.1 } = o, h = 0.74;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-light', '#8a5f3a', w, 0.05, d, 0, h - 0.05], ['metal-painted', '#3b4045', w * 0.6, h - 0.05, 0.1])) return;
  const L = Array.from({ length: 24 }, (_, i): [number, number] => { const a = -(i / 24) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.4 * w / 2, Math.sign(s) * Math.abs(s) ** 0.55 * d / 2]; });
  b.mat('wood-light', '#8a5f3a').at(0, h - 0.035, 0, (c) => c.extrude(L, 0.035, { bevel: 0.006 })).mat('metal-painted', '#3b4045');
  for (const s of [-1, 1]) b.box(0.08, h - 0.05, 0.08, { x: s * w * 0.3 }).box(0.08, 0.03, d * 0.7, { x: s * w * 0.3 }).box(0.08, 0.03, d * 0.6, { x: s * w * 0.3, y: h - 0.065 });
  b.box(w * 0.6, 0.05, 0.03, { y: h - 0.1 });
  for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * w * 0.27, s = i < 3 ? -1 : 1; b.mat('paper').box(0.21, 0.005, 0.297, { x, y: h, z: s * d * 0.28, ry: (i % 2) * 0.1 }).mat('plastic', '#2f5fb0').box(0.007, 0.007, 0.14, { x: x + 0.13, y: h, z: s * d * 0.28, ry: 0.2 }).mat('glass', '#dfeaec').cylinder(0.028, 0.1, { x: x - 0.16, y: h, z: s * d * 0.2, segments: 9 }); }
  b.mat('glass', '#cfe3e6'); turned(b, [[0.05, 0], [0.065, 0.08], [0.04, 0.2], [0.05, 0.24]], 0, h, 0, 12);
}

/** White board with marks on two feet or for the wall; back at z = 0, lower edge at y = 0. */
export function whiteBoard(b: B, o: { w?: number; h?: number; school?: boolean } = {}): void {
  const { w = 1.8, h = 1.1, school = false } = o, ink = school ? ['#f0f0e8', '#f0d060', '#f0a0b0'] : ['#2f5fb0', '#c8302a', '#2f8a4a'];
  if (plain(b, [school ? 'black' : 'white', school ? '#2f4a3e' : undefined, w, h, 0.03, 0, 0, -0.015])) return;
  b.mat(school ? 'wood-light' : 'metal-painted', school ? '#a8743f' : '#b9bec2').box(w, h, 0.03, { z: -0.015, bevel: 0.005 }).mat('white', school ? '#2f4a3e' : '#f8f8f6').box(w - 0.06, h - 0.06, 0.004, { y: 0.03, z: -0.031 });
  b.mat(school ? 'wood-light' : 'metal-painted', school ? '#a8743f' : '#b9bec2').box(w * 0.7, 0.012, 0.07, { y: 0.01, z: -0.065 });
  for (let i = 0; i < 3; i++) b.mat('plastic', ink[i]).box(0.12, 0.014, 0.014, { x: -0.3 + i * 0.18, y: 0.022, z: -0.07 });
  const t = (s: string, size: number, x: number, y: number, c: number): void => void b.mat('white', ink[c]).text(s, size, { x, y, z: -0.0335, depth: 0.0012, weight: 0.1 });
  if (school) { t('7 x 8 = 56', 0.13, w * 0.12, h * 0.68, 0); t('Ali ata bak', 0.11, w * 0.12, h * 0.42, 1); t('a² + b² = c²'.replace(/²/g, '2'), 0.09, w * 0.12, h * 0.2, 2); }
  else { t('HEDEF', 0.13, w * 0.22, h * 0.74, 0); t('1. PLAN', 0.08, w * 0.22, h * 0.55, 1); t('2. BÜTÇE', 0.08, w * 0.22, h * 0.4, 1); }
  b.mat('white', ink[2]);
  for (let i = 0; i < 5; i++) b.box(0.07, 0.08 + ((i * 3 + 1) % 5) * 0.07 + i * 0.03, 0.0015, { x: -w * 0.18 - i * 0.1, y: h * 0.2, z: -0.034 });
  b.box(0.56, 0.008, 0.0015, { x: -w * 0.18 - 0.2, y: h * 0.19, z: -0.034 });
}

/** Partition between desks, felt with notes pinned to it. */
export function officePartition(b: B, o: { w?: number; h?: number } = {}): void {
  const { w = 1.5, h = 1.35 } = o;
  b.collideBox(w, h, 0.06);
  if (plain(b, ['fabric', '#6f8694', w, h, 0.05])) return;
  b.mat('metal-painted', GREY).box(w, 0.03, 0.055, { y: h - 0.03 }).box(w, 0.03, 0.055, { y: 0.06 });
  for (const s of [-1, 1]) b.box(0.03, h, 0.055, { x: s * (w / 2 - 0.015) }).box(0.05, 0.02, 0.36, { x: s * (w / 2 - 0.1) }).box(0.03, 0.06, 0.03, { x: s * (w / 2 - 0.1) });
  b.mat('fabric', '#6f8694').box(w - 0.06, h - 0.12, 0.035, { y: 0.09 });
  for (let i = 0; i < 7; i++) b.mat('paper', pick(['#f4e27a', '#f4f1e8', '#f4b0b8', '#b0dcf0'], i)).at({ x: -w * 0.32 + (i % 4) * w * 0.2, y: h * 0.55 + (i % 3) * 0.17, z: -0.0185, rz: ((i * 3) % 5 - 2) * 0.05 }, (c) => c.box(0.09 + (i % 2) * 0.07, 0.09 + (i % 3) * 0.05, 0.001));
}

/** Curved reception desk with marble top, lamp strip and bell; the clerk stands at +Z. */
export function receptionDesk(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 2.2, color = '#5a3622' } = o, h = 1.1, d = 0.7, f = -d / 2;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', color, w, h, d])) return;
  b.mat('wood-dark', color).box(w, h - 0.12, 0.05, { y: 0.08, z: f + 0.06 }).box(w - 0.02, 0.03, d - 0.1, { y: 0.72, z: 0.05 });
  for (const s of [-1, 1]) b.box(0.05, h - 0.12, d - 0.08, { x: s * (w / 2 - 0.025), y: 0.08, z: 0.04 });
  for (let i = 0, n = Math.round(w / 0.16); i < n; i++) b.box(0.07, h - 0.2, 0.025, { x: -w / 2 + (i + 0.5) * (w / n), y: 0.12, z: f + 0.03, bevel: 0.008 });
  b.mat('brass').box(w + 0.01, 0.05, 0.06, { y: 0.03, z: f + 0.05 }).box(w + 0.01, 0.02, 0.03, { y: h - 0.07, z: f + 0.03 }).mat('led-amber', '#ffca80').box(w - 0.06, 0.012, 0.012, { y: h - 0.05, z: f + 0.012 });
  b.mat('marble').box(w + 0.08, 0.04, 0.36, { y: h - 0.04, z: f + 0.15, bevel: 0.008 });
  b.at({ x: -w * 0.15, y: 0.75, z: 0.14, ry: Math.PI }, (c) => computer(c));
  b.mat('brass').cylinder(0.045, 0.012, { x: w * 0.28, y: h, z: f + 0.13, segments: 14 }).dome(0.038, { x: w * 0.28, y: h + 0.012, rise: 0.032, z: f + 0.13, segments: 14 }).cylinder(0.005, 0.02, { x: w * 0.28, y: h + 0.04, z: f + 0.13, segments: 6 });
  b.mat('leather', '#6a2a22').box(0.34, 0.03, 0.24, { x: 0, y: h, z: f + 0.14, bevel: 0.004 }).mat('paper').box(0.32, 0.008, 0.22, { y: h + 0.028, z: f + 0.14 });
  b.mat('paper', '#5f9fbf').box(0.1, 0.2, 0.05, { x: -w * 0.38, y: h, z: f + 0.16 }).tint('#e8c860').box(0.1, 0.16, 0.05, { x: -w * 0.32, y: h, z: f + 0.16 });
}

/** Board of a hotel with keys on hooks and pigeon-holes with letters; back at z = 0. */
export function keyRack(b: B, o: { columns?: number; rows?: number } = {}): void {
  const { columns = 6, rows = 4 } = o, s = 0.17, w = columns * s + 0.08, h = rows * s + 0.08;
  if (plain(b, ['wood-dark', undefined, w, h, 0.12, 0, 0, -0.06])) return;
  b.mat('wood-dark').at({ z: -0.06 }, (c) => { shell(c, w, h, 0.12, 0.025); });
  for (let i = 1; i < columns; i++) b.box(0.012, h - 0.05, 0.1, { x: -w / 2 + 0.04 + i * s, y: 0.025, z: -0.055 });
  for (let r = 1; r < rows; r++) b.box(w - 0.05, 0.012, 0.1, { y: 0.04 + r * s, z: -0.055 });
  for (let r = 0; r < rows; r++) for (let i = 0; i < columns; i++) {
    const x = -w / 2 + 0.04 + (i + 0.5) * s, y = 0.04 + r * s, k = (i * 5 + r * 3) % 7;
    if (k < 5) b.mat('brass').box(0.005, 0.005, 0.02, { x, y: y + 0.13, z: -0.035 }).box(0.007, 0.05, 0.003, { x, y: y + 0.08, z: -0.044 }).mat('leather', '#8a2a22').box(0.032, 0.05, 0.008, { x, y: y + 0.03, z: -0.044, bevel: 0.002 });
    if (k % 3 === 0) b.mat('paper', k ? '#f4f1e8' : '#d8c8a0').at({ x: x + 0.02, y: y + 0.012, z: -0.075, rz: 0.12 }, (c) => c.box(0.1, 0.07, 0.003));
  }
}

/** Brass luggage trolley of a hotel with two suitcases. */
export function luggageTrolley(b: B): void {
  b.collideBox(1.05, 1.75, 0.6);
  if (plain(b, ['carpet', '#7a1f22', 1, 0.1, 0.58, 0, 0.14], ['brass', undefined, 1, 0.04, 0.04, 0, 1.75])) return;
  b.mat('brass').box(1.04, 0.05, 0.6, { y: 0.14, bevel: 0.012 }).mat('carpet', '#7a1f22').box(0.98, 0.012, 0.54, { y: 0.19 }).mat('brass');
  for (const z of [-0.26, 0.26]) b.tube([[-0.48, 0.18, z], [-0.48, 1.3, z], [-0.36, 1.58, z * 0.5], [0, 1.72, 0], [0.36, 1.58, z * 0.5], [0.48, 1.3, z], [0.48, 0.18, z]], 0.017, { segments: 8 });
  b.box(0.02, 0.02, 0.27, { x: -0.36, y: 1.57 }).box(0.02, 0.02, 0.27, { x: 0.36, y: 1.57 }).at({ x: -0.36, y: 1.58, rz: -Math.PI / 2 }, (c) => c.cylinder(0.012, 0.72, { segments: 7 })).sphere(0.04, { y: 1.72, segments: 10 });
  for (const x of [-0.42, 0.42]) for (const z of [-0.22, 0.22]) b.mat('rubber').at({ x, y: 0.07, z, rz: Math.PI / 2 }, (c) => c.cylinder(0.07, 0.03, { y: -0.015, segments: 12 })).mat('brass').box(0.04, 0.06, 0.05, { x, y: 0.09, z });
  suitcase(b, -0.12, 0.202, 0, 0.62, '#6a3a22');
  b.at({ x: 0.05, y: 0.49, z: 0.03, ry: 0.15 }, (c) => c.mat('leather', '#2f4a5a').box(0.5, 0.17, 0.36, { round: 0.025 }).mat('brass').box(0.02, 0.172, 0.365, { x: -0.14, bevel: 0.006 }).box(0.02, 0.172, 0.365, { x: 0.14, bevel: 0.006 }));
}
function suitcase(b: B, x: number, y: number, z: number, w: number, tint: string): void {
  b.mat('leather', tint).box(w, 0.28, 0.44, { x, y, z, round: 0.03 }).mat('leather', '#3a2418').box(0.035, 0.284, 0.446, { x: x - w * 0.28, y, z, bevel: 0.01 }).box(0.035, 0.284, 0.446, { x: x + w * 0.28, y, z, bevel: 0.01 }).box(0.13, 0.018, 0.025, { x, y: y + 0.14, z: z - 0.24, bevel: 0.006 });
}

/** Desk of the duty officer: high front with the word POLİS, radio, stamp and lamp; he sits at +Z. */
export function policeDesk(b: B, o: { w?: number } = {}): void {
  const { w = 1.9 } = o, d = 0.8, h = 1.08;
  b.collideBox(w, h, d);
  if (plain(b, ['white', '#2f4a6a', w, h, d])) return;
  b.mat('white', '#e8e6de').box(w, h - 0.05, 0.05, { y: 0.02, z: -d / 2 + 0.03 }).mat('white', '#2f4a6a').box(w + 0.004, 0.28, 0.056, { y: 0.42, z: -d / 2 + 0.03 });
  for (const s of [-1, 1]) b.mat('white', '#e8e6de').box(0.04, h - 0.05, d - 0.04, { x: s * (w / 2 - 0.02), y: 0.02 });
  b.mat('wood-light', '#a8794a').box(w + 0.04, 0.035, 0.32, { y: h - 0.035, z: -d / 2 + 0.13, bevel: 0.006 }).box(w - 0.08, 0.03, d - 0.1, { y: 0.72, z: 0.05 });
  b.mat('white', '#f4f4f0').text('POLİS', 0.17, { y: 0.475, z: -d / 2 + 0.002, depth: 0.012 });
  b.at({ x: 0.25, y: 0.75, z: 0.14, ry: Math.PI }, (c) => computer(c));
  b.mat('black').box(0.26, 0.13, 0.2, { x: -0.5, y: 0.75, z: 0.08, bevel: 0.006 }).mat('led-red').box(0.03, 0.012, 0.004, { x: -0.44, y: 0.84, z: 0.181 }).mat('black').cylinder(0.004, 0.34, { x: -0.58, y: 0.87, z: 0.04, segments: 5 });
  b.mat('paper').box(0.3, 0.03, 0.22, { x: -0.3, y: h, z: -d / 2 + 0.13, ry: 0.1 }).mat('wood-dark').cylinder(0.018, 0.02, { x: 0.05, y: h, z: -d / 2 + 0.12, segments: 9 }).cylinder(0.009, 0.05, { x: 0.05, y: h + 0.02, z: -d / 2 + 0.12, top: 0.016, segments: 8 });
}

/** Bars of a police cell, w wide, with sliding door as node `door`. */
export function cellBars(b: B, o: { w?: number; h?: number } = {}): void {
  const { w = 2.4, h = 2.3 } = o, dw = 0.85, n = Math.round(w / 0.11);
  b.collideBox(w - dw, h, 0.06, { x: -dw / 2 });
  if (plain(b, ['metal-painted', '#5a6670', w, h, 0.03])) return;
  b.mat('metal-painted', '#5a6670');
  for (const y of [0, 0.75, 1.5, h - 0.05]) b.box(y > 0 && y < 2 ? w - dw : w, 0.05, 0.02, { x: y > 0 && y < 2 ? -dw / 2 : 0, y });
  const at = Array.from({ length: n }, (_, i) => -w / 2 + 0.03 + (i * (w - 0.06)) / (n - 1));
  b.instances(at.filter((x) => x < w / 2 - dw).map((x) => ({ x, z: 0 })), (c) => c.cylinder(0.011, h - 0.02, { segments: 7 }));
  b.box(0.06, h, 0.05, { x: w / 2 - dw }).box(0.05, h, 0.05, { x: w / 2 - 0.025 });
  moving(b, 'door', [w / 2 - dw / 2, 0.055, -0.035], (c) => {
    c.mat('metal-painted', '#4a5660');
    for (const y of [0, 0.7, 1.45, h - 0.16]) c.box(dw, 0.05, 0.018, { y });
    c.instances(Array.from({ length: 8 }, (_, i) => ({ x: -dw / 2 + 0.03 + (i * (dw - 0.06)) / 7, z: 0 })), (k) => k.cylinder(0.011, h - 0.12, { segments: 7 }));
    c.mat('iron-black').box(0.12, 0.2, 0.05, { x: dw / 2 - 0.07, y: 0.95, bevel: 0.006 }).mat('brass').box(0.02, 0.035, 0.006, { x: dw / 2 - 0.07, y: 1.03, z: -0.028 });
  });
}

/** Narrow bed of a cell: board on chains with grey blanket; back at z = +0.35. */
export function cellBed(b: B): void {
  b.collideBox(1.9, 0.45, 0.7);
  if (plain(b, ['metal-painted', '#5a6670', 1.9, 0.12, 0.7, 0, 0.36])) return;
  b.mat('metal-painted', '#5a6670').box(1.9, 0.04, 0.7, { y: 0.36 });
  for (const s of [-1, 1]) { b.box(0.04, 0.36, 0.04, { x: s * 0.85, z: -0.28 }).box(0.04, 0.36, 0.04, { x: s * 0.85, z: 0.28 }); b.tube([[s * 0.9, 0.4, -0.32], [s * 0.9, 1.0, 0.34]], 0.006, { segments: 5 }); }
  b.mat('fabric', '#8f9490').box(1.86, 0.08, 0.66, { y: 0.4, round: 0.03 }).tint('#54606a').box(1.1, 0.035, 0.68, { x: -0.36, y: 0.465, round: 0.015 }).tint('#e4e2d8').box(0.36, 0.09, 0.5, { x: 0.7, y: 0.46, round: 0.04 });
}

/** Lockers in a row, one door open as node `door`. */
export function lockers(b: B, o: { count?: number; color?: string } = {}): void {
  const { count = 4, color = '#5f7f94' } = o, lw = 0.32, w = count * lw, h = 1.8, d = 0.45;
  b.collideBox(w, h, d);
  if (plain(b, ['metal-painted', color, w, h, d])) return;
  b.mat('metal-painted', color).at({ y: 0.06 }, (c) => { shell(c, w, h - 0.06, d - 0.02, 0.012, { z: 0.01 }); }).mat('black').box(w - 0.04, 0.06, d - 0.06);
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + lw * i;
    if (i) b.mat('metal-painted', color).box(0.012, h - 0.08, d - 0.04, { x, y: 0.07 });
    const leaf = (c: B): void => { c.mat('metal-painted', color).box(lw - 0.008, h - 0.09, 0.016, { x: lw / 2, z: 0.008, bevel: 0.003 }).mat('black'); for (let k = 0; k < 5; k++) panel(c, 0.13, 0.008, lw / 2, h - 0.3 + k * 0.024, -0.0008); c.mat('metal-painted', '#c2c7ca').box(0.02, 0.09, 0.02, { x: lw - 0.05, y: 0.82, z: -0.008 }).mat('white'); panel(c, 0.06, 0.03, lw / 2, h - 0.42, -0.0008); };
    if (i === 1) moving(b, 'door', [x, 0.07, -d / 2], leaf); else b.at(x, 0.07, -d / 2, leaf);
  }
  b.mat('fabric', '#2f3f57').box(0.22, 0.7, 0.16, { x: -w / 2 + lw * 1.5, y: 0.85, z: 0.05, round: 0.03 }).mat('metal-painted', '#b2b7ba').box(lw - 0.03, 0.012, d - 0.06, { x: -w / 2 + lw * 1.5, y: 1.6 });
  goodsRow(b, 'shoes', 0.28, 0.2, 0.3, 1, 0.08, -0.16);
}

/** Safe with wheel and dial: node `door`, bundles of money inside. */
export function safe(b: B): void {
  const w = 0.6, h = 0.8, d = 0.55;
  b.collideBox(w, h, d);
  if (plain(b, ['metal-painted', '#3f4f4a', w, h, d])) return;
  b.mat('metal-painted', '#3f4f4a').at({ y: 0.04 }, (c) => { shell(c, w, h - 0.04, d, 0.07); }).mat('black').box(w - 0.06, 0.04, d - 0.06).mat('metal-painted', '#8d9397').box(w - 0.15, 0.012, d - 0.12, { y: 0.4 });
  for (let i = 0; i < 10; i++) b.mat('paper', pick(['#8fb08a', '#b89ac0', '#d8b06a'], i)).box(0.13, 0.028, 0.065, { x: -0.14 + (i % 3) * 0.14, y: 0.11 + Math.floor(i / 3) * 0.03, z: -0.08 }).mat('white').box(0.03, 0.029, 0.067, { x: -0.14 + (i % 3) * 0.14, y: 0.11 + Math.floor(i / 3) * 0.03, z: -0.08 });
  b.mat('gold').box(0.16, 0.035, 0.06, { x: -0.08, y: 0.412, z: -0.06, taper: 0.85 }).box(0.16, 0.035, 0.06, { x: 0.1, y: 0.412, z: -0.06, taper: 0.85 });
  moving(b, 'door', [w / 2, 0.04, -d / 2], (c) => {
    c.mat('metal-painted', '#4a5c56').box(w - 0.004, h - 0.044, 0.05, { x: -w / 2, z: -0.027, bevel: 0.01 }).mat('metal-painted', '#8d9397').box(w - 0.16, h - 0.2, 0.03, { x: -w / 2, y: 0.078, z: 0.014 });
    c.at({ x: -w / 2 - 0.04, y: h * 0.52, z: -0.05, rx: -Math.PI / 2 }, () => { c.mat('chrome').cylinder(0.05, 0.02, { segments: 18 }).mat('black').cylinder(0.036, 0.026, { segments: 14 }); });
    c.at({ x: -w / 2 - 0.04, y: h * 0.3, z: -0.05, rx: -Math.PI / 2 }, () => { c.mat('brass').cylinder(0.016, 0.05, { segments: 8 }).torus(0.07, 0.008, { y: 0.035, segments: 16 }).box(0.14, 0.01, 0.01, { y: 0.038 }).box(0.01, 0.01, 0.14, { y: 0.038 }); });
  });
}

export const OFFICE: PropSet = {
  computer: { about: 'screen, keyboard and mouse, node picture glows; the user is at -Z', build: (b) => computer(b), tags: ['office', 'small', 'light'] },
  'computer-old': { about: 'old computer with thick screen, node picture glows', build: (b) => computer(b, { old: true }), tags: ['office', 'small', 'light'] },
  'office-desk': { about: 'office desk 1.5 m with computer, telephone and papers; the worker sits at -Z', build: (b, { seed }) => officeDesk(b, { seed }), spots: [{ ...seat(-0.1, 0.48, -0.62, Math.PI), kind: 'desk' }], tags: ['office', 'table', 'light'] },
  'director-desk': { about: 'heavy wooden desk 1.8 m with leather pad', build: (b, { seed }) => officeDesk(b, { seed, w: 1.8, d: 0.9, wood: true }), spots: [{ ...seat(0, 0.48, -0.7, Math.PI), kind: 'desk' }], tags: ['office', 'police', 'table', 'light'] },
  'office-chair': { about: 'office chair on castors, turns as the node chair', build: (b, { seed }) => officeChair(b, { color: pick(['#2b2f36', '#2f4f6a', '#6a2f2f'], seed) }), spots: [seat(0, 0.51, 0)], breaksAt: 1, mass: 14, tags: ['office', 'seat'] },
  'director-chair': { about: 'tall leather office chair', build: (b) => officeChair(b, { tall: true, color: '#3a2418' }), spots: [seat(0, 0.51, 0)], breaksAt: 1, mass: 18, tags: ['office', 'seat'] },
  'filing-cabinet': { about: 'steel cabinet with four drawers, one is the node drawer', build: (b) => filingCabinet(b), spots: [stand('cabinet', -0.7, 'pickup')], tags: ['office', 'police', 'storage'] },
  copier: { about: 'copying machine, node lid', build: (b) => copier(b), spots: [stand('counter', -0.65)], tags: ['office', 'light'] },
  'meeting-table': { about: 'meeting table 2.6 x 1.1 m with papers and water', build: (b) => meetingTable(b), tags: ['office', 'table'] },
  'white-board': { about: 'white board 1.8 x 1.1 m with a plan, back at z = 0', build: (b) => whiteBoard(b), tags: ['office', 'wall'] },
  'office-partition': { about: 'felt partition 1.5 x 1.35 m with notes', build: (b) => officePartition(b), breaksAt: 2, mass: 20, tags: ['office'] },
  'reception-desk': { about: 'hotel reception 2.2 m with bell and guest book; the clerk stands at +Z', build: (b) => receptionDesk(b), spots: [stand('counter', -0.7), behind(0.65, 0, 'idle')], tags: ['hotel', 'office', 'counter', 'light'] },
  'key-rack': { about: 'hotel key board with 24 pigeon-holes, back at z = 0', build: (b) => keyRack(b), tags: ['hotel', 'wall'] },
  'luggage-trolley': { about: 'brass luggage trolley with two suitcases', build: (b) => luggageTrolley(b), breaksAt: 3, mass: 45, tags: ['hotel'] },
  'police-desk': { about: 'duty desk of a police station 1.9 m; the officer is at +Z', build: (b) => policeDesk(b), spots: [stand('counter', -0.75), behind(0.7, 0, 'idle')], tags: ['police', 'counter', 'light'] },
  'cell-bars': { about: 'bars of a cell 2.4 x 2.3 m, sliding node door moves along x', build: (b) => cellBars(b), tags: ['police'] },
  'cell-bed': { about: 'plank bed of a cell 1.9 m', build: (b) => cellBed(b), spots: [seat(0, 0.48, -0.1), { position: [0, 0.48, 0], yaw: Math.PI / 2, pose: 'sit', kind: 'bed' }], tags: ['police', 'bed'] },
  lockers: { about: 'four steel lockers, the second is the node door', build: (b, { seed }) => lockers(b, { color: pick(['#5f7f94', '#7f8a7a', '#a85a3a'], seed) }), spots: [stand('wardrobe', -0.7, 'pickup')], tags: ['police', 'gym', 'school', 'storage'] },
  safe: { about: 'safe 0.8 m with money and gold, node door', build: (b) => safe(b), spots: [stand('safe', -0.75, 'crouch')], tags: ['office', 'bank', 'storage'] },
};
