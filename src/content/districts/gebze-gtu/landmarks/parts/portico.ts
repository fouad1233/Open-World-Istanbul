/**
 * Entrance side of the computer engineering building: a long box of terracotta tiles with five framed windows on four square columns, behind them
 * glass over two storeys, the glazed porch with the black sign, stone floor and three steps. Measured from a film: front wall at z = FRONT, axis at x = 0.
 */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Skin } from './front.ts';
import { DEEP, LIGHT_FRAME, PALE, PANEL } from './panels.ts';

export const FRONT = -22.6, GLASS = -19.7, FLOOR = 0.45;
const HALF = 10.35, SOFFIT = 8.99, BOX = { half: 11.12, out: 1.1, top: 13.39 };
/** Middles of the framed windows and of the columns between them. */
const WINDOWS = [-8.44, -4.22, 0, 4.22, 8.44], COLUMNS = [-6.33, -2.11, 2.11, 6.33];
const STEP = 0.15, TREAD = 0.32, EDGE = -25.2;
const TERRACOTTA: Skin = ['tile-white', '#cf8b72'], DARK_RED: Skin = ['plaster', '#5c2a22'], STONE: Skin = ['limestone-smooth', '#c6b9aa'], SIGN: Skin = ['metal-painted', '#1c2130'];

/** Upright piece that looks to -Z. */
const WALL_GLASS = '#9ac3c6', SHADED = '#344a45';
const face = (b: ModelBuilderApi, x0: number, y0: number, x1: number, y1: number, z: number): void => void b.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]);

/** Tiles of 0.63 x 0.21 m in straight rows on a flat piece; the texture has eight tiles in 1.2 m. */
function tiles(b: ModelBuilderApi, a: Vec3, c: Vec3): void {
  const w = Math.hypot(c[0] - a[0], c[2] - a[2]), h = c[1] - a[1], nx = (a[2] - c[2]) / w, nz = (c[0] - a[0]) / w, u = (w * 0.15) / 0.63, v = (h * 0.15) / 0.21;
  b.mesh([a[0], a[1], a[2], c[0], a[1], c[2], c[0], c[1], c[2], a[0], c[1], a[2]], [0, 1, 2, 0, 2, 3], { normals: [nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], uvs: [0, 0, u, 0, u, v, 0, v] });
}

function box(b: ModelBuilderApi): void {
  const { half, out, top } = BOX, z = FRONT - out, low = b.lod === 2 ? SOFFIT : SOFFIT + 0.16, high = b.lod === 2 ? top : top - 0.13;
  b.mat(...TERRACOTTA);
  if (b.lod === 2) tiles(b, [half, low, z], [-half, high, z]);
  else {
    const y0 = 9.85, y1 = 12.25, cuts = [half, ...WINDOWS.toReversed().flatMap((x) => [x + 1.2, x - 1.2]), -half];
    tiles(b, [half, low, z], [-half, y0, z]);
    tiles(b, [half, y1, z], [-half, high, z]);
    for (let i = 0; i < cuts.length; i += 2) tiles(b, [cuts[i]!, y0, z], [cuts[i + 1]!, y1, z]);
  }
  tiles(b, [-half, low, z], [-half, high, FRONT]);
  tiles(b, [half, low, FRONT], [half, high, z]);
  b.mat(...PANEL).quad([half, top, z], [-half, top, z], [-half, top, FRONT], [half, top, FRONT]);
  if (b.lod < 2) for (const [y0, y1] of [[SOFFIT, low], [high, top]] as const) b.box(half * 2 + 0.06, y1 - y0, out + 0.03, { y: y0, z: FRONT - (out + 0.03) / 2 });
  for (const x of WINDOWS) {
    const o = 1.33, i = 0.9, y0 = 9.72, y1 = y0 + o * 2, m = y0 + o, d = z - 0.12;
    if (b.lod === 2) {
      face(b.mat(...PANEL), x - o, y0, x + o, y1, z - 0.05);
      face(b.mat('window', PALE), x - i, m - i, x + i, m + i, z - 0.1);
      continue;
    }
    b.mat(...PANEL);
    for (const [w, h, dx, y] of [[o * 2, o - i, 0, y0], [o * 2, o - i, 0, m + i], [o - i, i * 2, (o + i) / 2, m - i], [o - i, i * 2, -(o + i) / 2, m - i]] as const) b.box(w, h, 0.42, { x: x + dx, y, z: d + 0.21 });
    face(b.mat('window', PALE), x - i, m - i, x + i, m + i, d + 0.34);
    if (!b.detail) continue;
    b.mat(...LIGHT_FRAME);
    for (const dx of [-i + 0.04, 0, i - 0.04]) b.box(0.08, i * 2, 0.06, { x: x + dx, y: m - i, z: d + 0.31, skip: 'tbk' });
    for (const y of [m - i, m - 0.04, m + i - 0.08]) b.box(i * 2, 0.08, 0.05, { x, y, z: d + 0.31, skip: 'lrk' });
  }
}

/** Glass wall of 20 x 8 panes; every pane hangs a little differently, as the wavy reflections show. */
function glassWall(b: ModelBuilderApi): void {
  const n = 20, rows = 8, w = (HALF * 2) / n, y0 = FLOOR + 0.03, h = (8.22 - y0) / rows;
  if (!b.detail) {
    face(b.mat('window', WALL_GLASS), -HALF, y0, HALF, 8.22, GLASS);
    face(b.mat('window', SHADED), -HALF, y0, HALF, y0 + h * 2, GLASS - 0.02);
    b.mat(...LIGHT_FRAME);
    for (let i = 0; i <= n; i++) face(b, -HALF + i * w - 0.03, y0, -HALF + i * w + 0.03, 8.22, GLASS - 0.05);
    for (let k = 0; k <= rows; k++) face(b, -HALF, y0 + k * h - 0.03, HALF, y0 + k * h + 0.03, GLASS - 0.05);
    return;
  }
  // The sky stands in the panes, the dark lawn in the two lowest rows and the shaded side of every column beside it.
  for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) {
    b.mat('window', k < 2 || i % 4 === 2 ? SHADED : WALL_GLASS);
    const x = -HALF + i * w, y = y0 + k * h, t = (): number => GLASS + b.random(-0.004, 0.004);
    b.quad([x + w, y, t()], [x, y, t()], [x, y + h, t()], [x + w, y + h, t()]);
  }
  b.mat(...LIGHT_FRAME);
  for (let i = 0; i <= n; i++) b.box(0.055, 8.22 - y0, 0.07, { x: Math.min(HALF - 0.03, Math.max(0.03 - HALF, -HALF + i * w)), y: y0, z: GLASS - 0.035, skip: 'tbk' });
  for (let k = 0; k <= rows; k++) b.box(HALF * 2, 0.055, 0.06, { y: y0 + k * h - 0.027, z: GLASS - 0.03, skip: 'lrk' });
  // A glazed door of one pane's width in the second bay from either side.
  for (const s of [-1, 1]) b.at(s * 5.7, FLOOR, GLASS - 0.06, () => {
    b.mat('window', '#3c5a59').box(0.96, 2.86, 0.03, { y: 0.03, skip: 'k' }).mat(...LIGHT_FRAME);
    for (const x of [-0.47, 0.47]) b.box(0.11, 2.9, 0.07, { x, skip: 'k' });
    for (const y of [0, 2.78]) b.box(1.05, 0.12, 0.07, { y, skip: 'k' });
    b.mat('steel').tube([[s * 0.4, 0.9, -0.03], [s * 0.4, 0.9, -0.1], [s * 0.4, 1.12, -0.1], [s * 0.4, 1.12, -0.03]], 0.013, { segments: 6 });
  });
}

/** Glazed porch before the glass wall: panel, double door, panel, and the black sign on top. */
function porch(b: ModelBuilderApi): void {
  const x0 = -2.35, x1 = 1.7, out = 1.2, z = GLASS - out, glazed = 2.88, sign = 0.88, w = x1 - x0, m = (x0 + x1) / 2;
  b.at(0, FLOOR, 0, () => {
    b.mat(...SIGN).box(w, sign, out, { x: m, y: glazed, z: z + out / 2, skip: 'k' });
    if (b.lod === 2) return;
    b.mat('window', '#33504e');
    face(b, x0, 0.05, x1, glazed, z + 0.05);
    for (const [x, s] of [[x0 + 0.05, -1], [x1 - 0.05, 1]] as const) b.quad(...(s < 0 ? [[x, 0.05, z], [x, 0.05, GLASS], [x, glazed, GLASS], [x, glazed, z]] : [[x, 0.05, GLASS], [x, 0.05, z], [x, glazed, z], [x, glazed, GLASS]]) as [Vec3, Vec3, Vec3, Vec3]);
    if (!b.detail) return;
    const bar = (a: number, e: number, y0: number, y1: number, d = 0.07): void => void b.box(e - a, y1 - y0, d, { x: (a + e) / 2, y: y0, z: z + 0.04, skip: 'k' });
    // From the left as one stands before it: panel 1.05 m, door 1.73 m, panel 1.25 m.
    const [left, right] = [0.65, -1.08];
    b.mat(...LIGHT_FRAME);
    for (const x of [x1 - 0.06, left + 0.06, right - 0.06, x0 + 0.06]) bar(x - 0.06, x + 0.06, 0, glazed);
    for (const [a, e] of [[left + 0.1, x1 - 0.1], [x0 + 0.1, right - 0.1]] as const) for (const y of [0, 0.98, 1.93, glazed - 0.09]) bar(a, e, y, y + (y ? 0.08 : 0.14), 0.05);
    bar(right, left, 2.05, 2.14, 0.05);
    bar(right, left, glazed - 0.06, glazed, 0.05);
    const leaf = (left - right) / 2;
    for (const s of [-1, 1]) b.at((left + right) / 2 + (s * leaf) / 2, 0, z - 0.005, () => {
      for (const x of [-1, 1]) b.box(0.09, 2.03, 0.055, { x: x * (leaf / 2 - 0.05), y: 0.015 });
      for (const [y, h] of [[0.015, 0.19], [0.97, 0.09], [1.95, 0.09]] as const) b.box(leaf - 0.18, h, 0.05, { y });
      for (const y of [0.12, 0.72, 1.35, 1.9]) b.mat('steel').box(0.03, 0.09, 0.03, { x: s * (leaf / 2 + 0.01), y, z: -0.03 }).mat(...LIGHT_FRAME);
    });
    // Bow handle on the left leaf, closer over it.
    const h = (left + right) / 2 + 0.09;
    b.mat('steel').tube([[h, 0.72, z - 0.03], [h + 0.02, 0.8, z - 0.075], [h + 0.05, 1.02, z - 0.1], [h + 0.02, 1.24, z - 0.075], [h, 1.32, z - 0.03]], 0.016, { segments: 7 });
    b.box(0.3, 0.05, 0.06, { x: left - 0.28, y: 2.0, z: z - 0.05 });
    b.sign('BİLGİSAYAR MÜHENDİSLİĞİ BÖLÜMÜ\nBİLİŞİM TEKNOLOJİLERİ ENSTİTÜSÜ\nVERİ BİLİMİ ve ANALİTİĞİ BÖLÜMÜ', w - 0.06, sign - 0.04, { x: m, y: glazed + 0.02, z: z - 0.012, background: SIGN[1]!, color: '#f4f5f6', font: 'sans', glow: 0.25 });
    b.mat('metal-painted', '#c9ccd0').box(w, 0.02, out, { x: m, y: glazed + sign, z: z + out / 2, skip: 'b' });
  });
}

function columns(b: ModelBuilderApi): void {
  for (const x of COLUMNS) {
    b.at(x, FLOOR, FRONT + 0.5, () => {
      b.mat(...PANEL).box(0.6, SOFFIT - FLOOR, 1, { skip: 'tb' });
      if (b.lod < 2) b.box(0.7, 1.5, 1.1, { skip: 'b' });
      if (b.detail) b.box(0.74, 0.03, 1.14, { y: 1.5 });
      b.collideBox(0.7, SOFFIT - FLOOR, 1.1);
    });
  }
  if (!b.detail) return;
  // Notice "no smoking" on the inner sides, and small round lamps under the soffit.
  for (const x of [COLUMNS[1]!, COLUMNS[2]!]) b.at({ x: x - 0.306, y: FLOOR + 1.62, z: FRONT + 0.42, ry: Math.PI / 2 }, () => {
    b.mat('white').box(0.3, 0.5, 0.008).mat('plastic', '#a8322e').at({ y: 0.35, z: -0.006, rx: -Math.PI / 2 }, () => b.torus(0.088, 0.013, { segments: 18 })).at({ y: 0.35, z: -0.008, rz: 0.78 }, () => b.box(0.175, 0.02, 0.005, { y: -0.01 }));
    b.mat('plastic', '#4a4c50').box(0.1, 0.02, 0.004, { y: 0.34, z: -0.006 });
    for (const y of [0.17, 0.13, 0.07, 0.04]) b.box(0.22, 0.016, 0.003, { y, z: -0.006 });
  });
  b.mat('metal-painted', '#dcdcd6');
  for (const x of WINDOWS) b.cylinder(0.075, 0.24, { x: x - 1.1, y: SOFFIT - 0.24, z: GLASS - 0.5, segments: 10 });
}

/** Stone floor before the glass and three long steps down to the square. The floor goes on along the southern wing behind a low wall. */
function steps(b: ModelBuilderApi): void {
  const south = 21.6, wall = -25.0, end = -11.0;
  b.solid(() => {
    b.mat(...STONE).box(HALF + 1.2 - end, FLOOR, GLASS - EDGE, { x: (HALF + 1.2 + end) / 2, z: (GLASS + EDGE) / 2, skip: 'b' });
    b.box(south - HALF - 1.2, FLOOR, FRONT - wall, { x: (south + HALF + 1.2) / 2, z: (FRONT + wall) / 2, skip: 'b' });
    for (let i = 1; i < 3; i++) b.box(HALF + 0.6 - end, FLOOR - i * STEP, TREAD, { x: (HALF + 0.6 + end) / 2, z: EDGE - (i - 0.5) * TREAD, skip: 'bk' });
  });
  if (!b.detail) return;
  // The slabs of the treads stand out a little over the risers.
  for (let i = 0; i < 3; i++) b.box(HALF + 0.6 - end, 0.035, 0.05, { x: (HALF + 0.6 + end) / 2, y: FLOOR - i * STEP - 0.035, z: EDGE - i * TREAD - 0.02 });
  b.mat('concrete', '#8f897d').box(south - HALF - 1.2, FLOOR, 0.05, { x: (south + HALF + 1.2) / 2, z: wall - 0.02, skip: 'b' });
  // Joints of the floor: long slabs, every other row shifted.
  b.mat('concrete', '#8a7d6f');
  for (let z = EDGE + 0.3, r = 0; z < GLASS; z += 0.3, r++) {
    b.box(HALF + 1 - end, 0.002, 0.007, { x: (HALF + 1 + end) / 2, y: FLOOR, z, skip: 'blrfk' });
    for (let x = end + 0.5 + (r % 3) * 0.4; x < HALF + 1; x += 1.2) b.box(0.007, 0.002, 0.3, { x, y: FLOOR, z: z - 0.15, skip: 'blrfk' });
  }
}

export function portico(b: ModelBuilderApi): void {
  box(b);
  if (b.lod === 2) return face(b.mat('window', DEEP), -HALF, 0, HALF, SOFFIT, FRONT - 0.05);
  // Piece of the top storey that closes the recess over the soffit.
  b.mat(...PANEL).quad([HALF + 0.8, SOFFIT, FRONT - BOX.out], [HALF + 0.8, SOFFIT, GLASS], [-HALF - 0.8, SOFFIT, GLASS], [-HALF - 0.8, SOFFIT, FRONT - BOX.out]);
  face(b.mat(...DARK_RED), -HALF, 8.22, HALF, SOFFIT, GLASS - 0.09);
  glassWall(b);
  porch(b);
  columns(b);
  steps(b);
  b.mat('metal-painted', '#c6c8cd');
  for (const s of [-1, 1]) b.box(0.12, SOFFIT - 0.35, 0.12, { x: s * 11.05, y: 0.35, z: FRONT - 0.07, skip: 'tk' });
  b.light([-0.3, 3.9, GLASS - 2.2], { color: '#ffe9c8', intensity: 90, range: 13, when: 'night' }).light([6, 7.8, GLASS - 1.4], { color: '#fff0d8', intensity: 120, range: 14, when: 'night' }).light([-6, 7.8, GLASS - 1.4], { color: '#fff0d8', intensity: 120, range: 14, when: 'night' });
  b.anchor('door.main', [-0.2, FLOOR, GLASS - 2.3], 0);
}
