import type { OpeningSpec, Vec2 } from '@contracts';
import { clockFace } from '../ottoman/civic.ts';
import { moulding } from '../ottoman/shapes.ts';
import { type WindowRow, masonry } from './masonry.ts';
import { type B, bar, circle, copies, fit, plate, ringPath, spread } from './parts.ts';

export interface WaterTerminalOptions {
  /** Raised letters over the entrance; empty = none. */
  name?: string;
  /** Length of the front between the axes of the corner towers. */
  length?: number;
  depth?: number;
  /** Length of the wings behind the body at -X and +X: Haydarpaşa has one short and one long leg. */
  wings?: readonly [right: number, left: number];
  stone?: string;
  slate?: string;
  hour?: number;
  stairs?: boolean;
}

const EAVES = 20.4, WINDOW = { panes: [2, 3], surround: 0.16, sill: true, trim: 'limestone-smooth' } as const;

/** Rows of a front: rusticated ground floor with great arches, two tall storeys, a low one under the cornice. */
const ROWS: readonly WindowRow[] = [
  { y: 1.5, w: 2.1, h: 4.2, shape: 'round', window: { panes: [3, 3], surround: 0 } },
  { y: 7.7, w: 1.5, h: 3.1, window: { ...WINDOW, hood: 'pediment' } },
  { y: 12.5, w: 1.5, h: 2.7, window: { ...WINDOW, hood: 'flat' } },
  { y: 17.1, w: 1.35, h: 1.7, window: WINDOW },
];
const PLAIN: readonly WindowRow[] = ROWS.map((r) => ({ ...r, window: { panes: [2, 2] as Vec2, surround: 0 } }));

/** Round corner tower with a steep slate cone, for a corner of a large building; centre on the axis, `front` = direction the middle window looks to. */
export function cornerTower(b: B, o: { r?: number; h?: number; roof?: number; stone?: string; slate?: string; front?: number; sweep?: number } = {}): void {
  const { r = 5.2, h = EAVES + 2.6, roof = 15.5, stone = '#b8a783', slate = '#4d555c', front = 0, sweep = Math.PI * 1.5 } = o, n = [32, 16, 8][b.lod]!, length = r * sweep;
  b.mat('limestone', stone);
  if (b.lod === 2) b.cylinder(r, h, { segments: n, caps: false });
  else b.at({ ry: front }, (c) => c.at(0, 0, -r, (d) => masonry(d, { length, h, axes: Math.round(length / 3.6), rows: [...ROWS.map((q) => ({ ...q, w: q.w * 0.72, window: { panes: [1, 2] as Vec2, surround: 0 } })), { y: h - 2.3, w: 0.9, h: 1.3, shape: 'round' as const }], mat: 'limestone', color: stone, radius: r })));
  b.collideCylinder(r, h);
  if (b.lod < 2) {
    b.mat('limestone-smooth', '#c9ba9a');
    for (const [y, out, t] of [[0, 0.3, 1], [6.3, 0.25, 0.5], [EAVES - 0.5, 0.25, 0.5], [h - 0.7, 0.55, 0.7]] as const) b.sweep([[0, 0], [out * 0.5, 0], [out, t * 0.6], [out, t], [0, t]], ringPath(r, n, y), { closed: true, smooth: false });
  }
  // Hollow bell of slate, then a stone lantern with its own little dome.
  const neck = r * 0.3, y1 = h + roof * 0.52, y2 = h + roof * 0.74;
  b.mat('lead-dark', slate).lathe([[r + 0.7, h - 0.05], [r + 0.55, h + 0.3], [r * 0.8, h + roof * 0.13], [r * 0.53, h + roof * 0.3], [neck * 1.15, y1]], { segments: n });
  b.mat('limestone-smooth', stone);
  if (b.detail) {
    b.cylinder(neck * 1.35, 0.5, { y: y1 - 0.25, segments: 16 }).cylinder(neck * 1.3, 0.45, { y: y2 - 0.45, segments: 16 }).ring(8, neck * 0.98, (c) => c.box(0.42, y2 - y1, 0.42, { y: y1 }));
    b.mat('black').cylinder(neck * 0.7, y2 - y1, { y: y1, segments: 10 });
  } else b.cylinder(neck * 1.15, y2 - y1, { y: y1, segments: 8 });
  b.mat('lead-dark', slate).lathe([[neck * 1.4, y2], [neck * 1.25, y2 + 0.5], [neck * 0.75, y2 + 1.3], [neck * 0.3, y2 + 1.9], [0.12, h + roof]], { segments: b.detail ? 16 : 8 });
  b.mat('copper-green').cylinder(0.07, 1.8, { y: h + roof - 0.2, top: 0.03, segments: 6 });
  if (b.detail) {
    b.sphere(0.26, { y: h + roof - 0.1, segments: 8 });
    for (const a of [0, 1, 2, 3, 4, 5]) b.at({ ry: (a * Math.PI) / 3 }, (c) => c.at(0, h + roof * 0.1, -r * 0.88, (d) => dormer(d, 0.9, 1.2, slate)));
  }
}

/** Roof window with a small gable, back at z = 0 on the slope behind it, sill at y = 0. */
export function dormer(b: B, w = 1.5, h = 1.7, slate = '#4d555c'): void {
  b.mat('limestone-smooth', '#c9ba9a').box(w, h, 1.9, { z: 0.55, skip: 'bk' });
  if (b.lod === 0) b.mat('window').quad([w * 0.32, 0.25, -0.42], [-w * 0.32, 0.25, -0.42], [-w * 0.32, h - 0.2, -0.42], [w * 0.32, h - 0.2, -0.42]).mat('white').box(0.06, h - 0.45, 0.03, { y: 0.25, z: -0.43 });
  b.mat('lead-dark', slate);
  bar(b, [[-w / 2 - 0.18, h - 0.05], [w / 2 + 0.18, h - 0.05], [0, h + w * 0.55]], 2.4, { z: 0.7 });
}

/** Steep hipped slate roof with a row of dormers on both long sides, eaves at y = 0, long side along x. */
export function slateRoof(b: B, w: number, d: number, h: number, o: { slate?: string; dormers?: number; step?: number; front?: boolean; back?: boolean } = {}): void {
  const { slate = '#4d555c', step = 4.6, front = true, back = true } = o;
  b.mat('lead-dark', slate).roof('hip', w, d, h, { overhang: 0.7, thickness: b.lod === 0 ? 0.2 : 0 });
  if (b.lod === 2) return;
  const xs = fit(w - d * 0.75, step), up = h * 0.2, z = -d / 2 + (d / 2) * 0.2 + 0.1;
  const places = [...(front ? xs.map((x) => ({ x, y: up, z })) : []), ...(back ? xs.map((x) => ({ x, y: up, z: -z, ry: Math.PI })) : [])];
  copies(b, places, (c) => dormer(c, 1.5, 1.7, slate));
  if (b.detail) b.mat('copper-green').box(w - d * 0.9, 0.25, 0.3, { y: h - 0.12 });
}

/** Baroque gable with volutes and a clock, foot at y = 0, front on z = 0. */
export function clockGable(b: B, o: { w?: number; h?: number; stone?: string; hour?: number } = {}): void {
  const { w = 20, h = 11, stone = '#bdac88', hour = 9.1 } = o, k = w / 20, j = h / 11;
  const half: Vec2[] = [[10, 0], [10, 2.4], [8.8, 2.6], [8.2, 3.6], [7.2, 4.6], [6, 5], [5.8, 5.4], [5.5, 6.6], [4.8, 7.6], [3.6, 8.1], [3.4, 8.5], [3, 9.6], [1.8, 10.5], [0, 11]];
  const outline = [...half, ...half.slice(0, -1).reverse().map(([x, y]): Vec2 => [-x, y])].map(([x, y]): Vec2 => [x * k, y * j]);
  b.mat('limestone', stone);
  plate(b, outline, 0.9, { z: 0.9 });
  if (b.lod === 2) return;
  b.mat('limestone-smooth', '#cdbf9f');
  for (const [y, half] of [[2.4, 10.1], [5.1, 6.2], [8.15, 3.8]] as const) b.box(half * 2 * k, 0.35, 1.3, { y: y * j - 0.2, z: 0.4 });
  const cy = 5.9 * j, r = 1.55 * Math.min(k, j);
  plate(b, circle(r * 1.45, b.detail ? 28 : 12, 0, cy), 0.25, { z: 0.02 });
  clockFace(b, { r, y: cy, z: -0.25, hour });
  if (!b.detail) return;
  b.mat('limestone-smooth', '#cdbf9f');
  for (const s of [-1, 1]) {
    for (const [x, y] of [[9.4, 2.6], [5.7, 5.3], [3.3, 8.4]] as const) b.at(s * x * k, y * j, 0.4, (c) => { c.box(0.6, 0.7, 0.6).cylinder(0.18, 0.3, { y: 0.7, segments: 8 }); c.sphere(0.36, { y: 0.95, segments: 10 }).cone(0.12, 0.7, { y: 1.55, segments: 8 }); });
    b.at({ x: s * 3.1 * k, y: 4.4 * j, z: -0.03 }, (c) => { for (let i = 0; i < 3; i++) c.box(0.35, 1.5 - i * 0.35, 0.12, { x: s * i * 0.42 }); });
  }
  b.cylinder(0.3, 0.6, { y: h - 0.05, z: 0.45, top: 0.2, segments: 8 }).mat('copper-green').cylinder(0.05, 4.2, { y: h + 0.5, z: 0.45, segments: 6 });
  for (const x of spread(4, 2.8)) b.at(x * k, 0.35 * j, 0, (c) => c.window(1.1, 1.6, { shape: 'round', panes: [2, 2], surround: 0.14 }));
}

/** Terminal of the Haydarpaşa type over the water: sandstone palace in U shape with two round corner towers, steep slate roofs, clock gable, giant pilasters and a flight of steps to the quay; front to -Z. */
export function waterTerminal(b: B, o: WaterTerminalOptions = {}): void {
  const { name = 'HAYDARPAŞA', length = 62, depth = 17, wings = [34, 54], stone = '#b8a783', slate = '#4d555c', hour = 9.1, stairs = true } = o;
  const front = -depth / 2, back = depth / 2, r = 5.2, side = length - 2 * r * 0.72, mid = 21, bay = (side - mid) / 2, axes = Math.round(bay / 4.1), wing = 14.5;
  const wall = (c: B, l: number, rows = ROWS, extra: readonly OpeningSpec[] = [], n = Math.max(1, Math.round(l / 4.1))): void => masonry(c, { length: l, h: EAVES, axes: n, rows, mat: 'limestone', color: stone, extra });
  for (const s of [-1, 1]) {
    b.at(s * (mid / 2 + bay / 2), 0, front, (c) => { wall(c, bay, ROWS, [], axes); pilasters(c, bay, axes); });
    b.at({ x: (s * length) / 2, z: front }, (c) => cornerTower(c, { r, stone, slate, front: s > 0 ? -Math.PI / 4 : Math.PI / 4 }));
  }
  // The middle stands forward and carries the gable.
  const out = 1.5;
  b.at(0, 0, front - out, (c) => {
    const step = mid / 5;
    wall(c, mid, [{ ...ROWS[0]!, y: 0.2, h: 5.8, w: 3.4, skip: [0, 4], window: undefined as never }, { ...ROWS[0]!, skip: [1, 2, 3] }, { ...ROWS[1]!, w: 1.9, h: 3.5, shape: 'round' as const, window: { panes: [2, 3] as Vec2, surround: 0.16 } }, ROWS[2]!, ROWS[3]!].map((q) => (q.window ? q : { y: q.y, w: q.w, h: q.h, shape: 'round' as const, skip: [0, 4], window: { panes: [2, 4] as Vec2, frame: 'wood-dark', surround: 0 } })), [], 5);
    pilasters(c, mid, 5);
    c.at(0, EAVES, 0, (d) => clockGable(d, { w: 13, h: 9.4, hour, stone }));
    if (c.lod < 2) {
      // Balcony over the doors on consoles.
      c.mat('limestone-smooth', '#cdbf9f').box(step * 3.2, 0.3, 1.9, { y: 6.9, z: -0.95, bevel: c.detail ? 0.05 : 0 });
      for (const x of spread(4, step)) c.box(0.45, 0.9, 1.4, { x, y: 6, z: -0.7, taper: [1, 1.2] });
      c.at(0, 7.2, 0, (d) => { d.mat('limestone-smooth', '#cdbf9f').balustrade([[step * 1.55, 0, 0], [step * 1.55, 0, -1.75], [-step * 1.55, 0, -1.75], [-step * 1.55, 0, 0]], { style: 'turned', h: 1, step: 0.28, post: step }); });
      if (name && c.detail) c.mat('iron-black').text(name, 0.8, { y: 16, z: 0, depth: 0.12, spacing: 0.18 });
    }
    c.collideBox(mid, EAVES, out + 0.6, { z: (out + 0.6) / 2 });
  });
  b.mat('limestone', stone);
  for (const s of [-1, 1]) b.at({ x: (s * mid) / 2, z: front - out / 2, ry: (-s * Math.PI) / 2 }, (c) => c.box(out, EAVES, 0.4, { z: 0.2 }));
  // Back of the body and the two legs of the U.
  const [near, far] = wings, inner = length - 2 * (wing - r * 0.4);
  b.at({ z: back, ry: Math.PI }, (c) => wall(c, inner, PLAIN));
  b.mat('limestone', stone);
  for (const [s, l] of [[-1, near], [1, far]] as const) {
    const cx = s * (length / 2 + r * 0.4 - wing / 2), z0 = front + r * 0.6, zl = back + l - z0;
    b.at({ x: cx + (s * wing) / 2, z: z0 + zl / 2, ry: (-s * Math.PI) / 2 }, (c) => { wall(c, zl); pilasters(c, zl, Math.round(zl / 4.1)); });
    if (l > 1) b.at({ x: cx - (s * wing) / 2, z: back + l / 2, ry: (s * Math.PI) / 2 }, (c) => wall(c, l, PLAIN));
    b.at({ x: cx, z: back + l, ry: Math.PI }, (c) => { wall(c, wing, ROWS, [], 3); pilasters(c, wing, 3); });
    b.collideBox(wing, EAVES, zl, { x: cx, z: z0 + zl / 2 });
    b.at({ x: cx, y: EAVES + 0.5, z: (front + 1 + back + l) / 2, ry: Math.PI / 2 }, (c) => slateRoof(c, depth + l - 1, wing, 9.6, { slate }));
  }
  b.collideBox(length, EAVES, depth);
  b.at(0, EAVES + 0.5, 0, (c) => { slateRoof(c, length, depth, 11, { slate, front: false }); });
  b.mat('lead-dark', slate);
  bar(b, [[-5.2, EAVES + 0.4], [5.2, EAVES + 0.4], [3.6, EAVES + 4.2], [0, EAVES + 7.6], [-3.6, EAVES + 4.2]], depth / 2, { z: front - out + 0.8 + depth / 4 });
  bar(b, [[-mid / 2, EAVES], [mid / 2, EAVES], [mid / 2, EAVES + 0.5], [-mid / 2, EAVES + 0.5]], 3, { z: front });
  // Two smaller gables over the sides of the front.
  for (const s of [-1, 1]) b.at(s * (mid / 2 + bay / 2), EAVES + 0.2, front + 0.1, (c) => { sideGable(c, stone); c.mat('lead-dark', slate); bar(c, [[-2.9, 0.4], [2.9, 0.4], [1.7, 3], [0, 4.6], [-1.7, 3]], 5, { z: 3.2 }); });
  if (b.lod < 2) {
    b.mat('limestone-smooth', '#c9ba9a');
    for (const x of [-length * 0.35, -length * 0.15, length * 0.15, length * 0.35]) b.at(x, EAVES + 2.6, front + 1.9, (c) => dormer(c, 1.9, 2.2, slate));
    b.mat('brick-old');
    for (const x of [-length * 0.24, length * 0.26]) b.box(1.4, 13, 1, { x, y: EAVES, z: 2 });
  }
  if (stairs) {
    b.mat('granite', '#a29c90');
    b.at(0, 0, front - out - 4.6, (c) => c.solid((d) => d.stairs(mid + 6, 0.15, 0.36, 8, { solid: true }).box(mid + 6, 1.2, 1.8, { z: 3.7 })));
  }
  if (b.detail) for (const x of [-20, -7, 7, 20]) b.light([x, 5.5, front - 4.5], { color: '#ffcf8f', intensity: 170, range: 20, when: 'night' });
  b.anchor('door.main', [0, 1.2, front - out - 1.5]).anchor('tracks', [0, 1.1, back + 6], Math.PI);
}

/** Small ornate gable of a front: stepped volutes, one arched window, ball on top; back on z = 0.8. */
function sideGable(b: B, stone: string): void {
  const half: Vec2[] = [[3.6, 0], [3.6, 1.2], [3, 1.5], [2.6, 2.5], [2.1, 3.2], [2, 4.2], [1.3, 5], [0, 5.5]];
  b.mat('limestone', stone);
  plate(b, [...half, ...half.slice(0, -1).reverse().map(([x, y]): Vec2 => [-x, y])], 0.8, { z: 0.8 });
  if (b.lod === 2) return;
  b.mat('limestone-smooth', '#cdbf9f').box(7.4, 0.3, 1.1, { y: 1.05, z: 0.4 }).box(4.4, 0.25, 1.05, { y: 3.1, z: 0.4 });
  if (!b.detail) return;
  for (const [x, y] of [[-3.3, 1.35], [3.3, 1.35], [0, 5.4]] as const) b.box(0.45, 0.5, 0.45, { x, y, z: 0.4 }).sphere(0.28, { x, y: y + 0.45, z: 0.4, segments: 10 });
  b.at(0, 1.45, 0, (c) => c.window(1.4, 1.6, { shape: 'round', panes: [2, 2], surround: 0.16 }));
}

/** Rustication, giant pilasters between the windows, string courses and cornice of a stone front. */
function pilasters(b: B, length: number, axes: number): void {
  if (b.lod === 2) return;
  const step = length / axes, tone = '#c9ba9a';
  b.mat('limestone-smooth', tone);
  const line: Array<readonly [number, number]> = [[length / 2, 0], [-length / 2, 0]];
  for (const [y, s, p] of [[6.2, 0.9, 0], [16.2, 0.6, 1], [EAVES - 0.3, 1.5, 0]] as const) moulding(b, line, y, s, p ? [[0, 0], [0.14, 0.05], [0.14, 0.3], [0, 0.4]] : undefined, false);
  b.box(length, 1.1, 0.24, { z: 0, skip: 'k' });
  copies(b, spread(axes + 1, step).map((x) => ({ x, z: 0 })), (c) => {
    c.mat('limestone-smooth', tone).box(0.75, 9.2, 0.24, { y: 6.9, skip: 'bk' });
    if (!c.detail) return;
    c.box(0.95, 0.5, 0.34, { y: 15.7, skip: 'k' }).box(0.95, 0.4, 0.32, { y: 6.8, skip: 'k' }).box(0.6, 3.4, 0.18, { y: 16.7, skip: 'bk' });
    c.mat('ashlar-rough', '#ab9670');
    for (let i = 0; i < 8; i++) c.box(i % 2 ? 0.85 : 1.1, 0.55, 0.2, { y: 1.15 + i * 0.63, skip: 'k' });
  }, 12);
}
