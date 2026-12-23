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
  const { r = 5.2, h = EAVES + 2.6, roof = 14.5, stone = '#cdbd9c', slate = '#4d555c', front = 0, sweep = Math.PI * 1.5 } = o, n = [32, 16, 8][b.lod]!, length = r * sweep;
  b.mat('limestone', stone);
  if (b.lod === 2) b.cylinder(r, h, { segments: n, caps: false });
  else b.at({ ry: front }, (c) => c.at(0, 0, -r, (d) => masonry(d, { length, h, axes: Math.round(length / 3.6), rows: [...ROWS.map((q) => ({ ...q, w: q.w * 0.72, window: { panes: [1, 2] as Vec2, surround: q.shape ? 0 : 0.16 } })), { y: h - 2.3, w: 0.9, h: 1.3, shape: 'round' as const }], mat: 'limestone', color: stone, radius: r })));
  b.collideCylinder(r, h);
  if (b.lod < 2) {
    b.mat('limestone-smooth', '#d9ccb0');
    for (const [y, out, t] of [[0, 0.3, 1], [6.3, 0.25, 0.5], [EAVES - 0.5, 0.25, 0.5], [h - 0.7, 0.55, 0.7]] as const) b.sweep([[0, 0], [out * 0.5, 0], [out, t * 0.6], [out, t], [0, t]], ringPath(r, n, y), { closed: true, smooth: false });
  }
  // The cone is a little hollow, like a bell.
  b.mat('lead-dark', slate).lathe([[r + 0.7, h - 0.05], [r + 0.55, h + 0.3], [r * 0.78, h + roof * 0.26], [r * 0.42, h + roof * 0.6], [0.16, h + roof]], { segments: n });
  b.mat('copper-green').cylinder(0.12, 2.2, { y: h + roof - 0.3, top: 0.03, segments: 6 });
  if (b.detail) {
    b.sphere(0.32, { y: h + roof + 0.2, segments: 8 });
    for (const a of [0, 1, 2, 3, 4, 5]) b.at({ ry: (a * Math.PI) / 3 }, (c) => c.at(0, h + roof * 0.17, -r * 0.88, (d) => dormer(d, 0.9, 1.2, slate)));
  }
}

/** Roof window with a small gable, back at z = 0 on the slope behind it, sill at y = 0. */
export function dormer(b: B, w = 1.5, h = 1.7, slate = '#4d555c'): void {
  b.mat('limestone-smooth', '#d9ccb0').box(w, h, 1.9, { z: 0.55, skip: 'bk' });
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
  const { w = 20, h = 11, stone = '#d3c5a6', hour = 9.1 } = o, k = w / 20, j = h / 11;
  const half: Vec2[] = [[10, 0], [10, 2.4], [8.8, 2.6], [8.2, 3.6], [7.2, 4.6], [6, 5], [5.8, 5.4], [5.5, 6.6], [4.8, 7.6], [3.6, 8.1], [3.4, 8.5], [3, 9.6], [1.8, 10.5], [0, 11]];
  const outline = [...half, ...half.slice(0, -1).reverse().map(([x, y]): Vec2 => [-x, y])].map(([x, y]): Vec2 => [x * k, y * j]);
  b.mat('limestone', stone);
  plate(b, outline, 0.9, { z: 0.9 });
  if (b.lod === 2) return;
  b.mat('limestone-smooth', '#dccfb4');
  for (const [y, half] of [[2.4, 10.1], [5.1, 6.2], [8.15, 3.8]] as const) b.box(half * 2 * k, 0.35, 1.3, { y: y * j - 0.2, z: 0.4 });
  const cy = 5.9 * j, r = 1.55 * Math.min(k, j);
  plate(b, circle(r * 1.45, b.detail ? 28 : 12, 0, cy), 0.25, { z: 0.02 });
  clockFace(b, { r, y: cy, z: -0.25, hour });
  if (!b.detail) return;
  b.mat('limestone-smooth', '#dccfb4');
  for (const s of [-1, 1]) {
    for (const [x, y] of [[9.4, 2.6], [5.7, 5.3], [3.3, 8.4]] as const) b.at(s * x * k, y * j, 0.4, (c) => { c.box(0.6, 0.7, 0.6).cylinder(0.18, 0.3, { y: 0.7, segments: 8 }); c.sphere(0.36, { y: 0.95, segments: 10 }).cone(0.12, 0.7, { y: 1.55, segments: 8 }); });
    b.at({ x: s * 3.1 * k, y: 4.4 * j, z: -0.03 }, (c) => { for (let i = 0; i < 3; i++) c.box(0.35, 1.5 - i * 0.35, 0.12, { x: s * i * 0.42 }); });
  }
  b.cylinder(0.3, 0.6, { y: h - 0.05, z: 0.45, top: 0.2, segments: 8 }).mat('copper-green').cylinder(0.05, 4.2, { y: h + 0.5, z: 0.45, segments: 6 });
  for (const x of spread(4, 2.8)) b.at(x * k, 0.35 * j, 0, (c) => c.window(1.1, 1.6, { shape: 'round', panes: [2, 2], surround: 0.14 }));
}

/** Terminal of the Haydarpaşa type over the water: sandstone palace in U shape with two round corner towers, steep slate roofs, clock gable, giant pilasters and a flight of steps to the quay; front to -Z. */
export function waterTerminal(b: B, o: WaterTerminalOptions = {}): void {
  const { name = 'HAYDARPAŞA', length = 62, depth = 17, wings = [34, 54], stone = '#cdbd9c', slate = '#4d555c', hour = 9.1, stairs = true } = o;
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
    wall(c, mid, [{ ...ROWS[0]!, y: 0.2, h: 5.6, w: 2.7, skip: [0, 4], window: undefined as never }, { ...ROWS[0]!, skip: [1, 2, 3] }, { ...ROWS[1]!, w: 1.9, h: 3.5, shape: 'round' as const, window: { panes: [2, 3] as Vec2, surround: 0.16 } }, ROWS[2]!, ROWS[3]!].map((q) => (q.window ? q : { y: q.y, w: q.w, h: q.h, shape: 'round' as const, skip: [0, 4], window: { panes: [2, 4] as Vec2, frame: 'wood-dark', surround: 0 } })), [], 5);
    pilasters(c, mid, 5);
    c.at(0, EAVES, 0, (d) => clockGable(d, { w: mid, h: 11, hour, stone }));
    if (c.lod < 2) {
      // Balcony over the doors on consoles.
      c.mat('limestone-smooth', '#dccfb4').box(step * 3.2, 0.3, 1.9, { y: 6.9, z: -0.95, bevel: c.detail ? 0.05 : 0 });
      for (const x of spread(4, step)) c.box(0.45, 0.9, 1.4, { x, y: 6, z: -0.7, taper: [1, 1.2] });
      c.at(0, 7.2, 0, (d) => { d.mat('limestone-smooth', '#dccfb4').balustrade([[step * 1.55, 0, 0], [step * 1.55, 0, -1.75], [-step * 1.55, 0, -1.75], [-step * 1.55, 0, 0]], { style: 'turned', h: 1, step: 0.28, post: step }); });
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
  bar(b, [[-7.4, EAVES + 0.4], [7.4, EAVES + 0.4], [5.4, EAVES + 4.6], [0, EAVES + 9.6], [-5.4, EAVES + 4.6]], depth / 2, { z: front - out + 0.8 + depth / 4 });
  if (b.lod < 2) {
    b.mat('limestone-smooth', '#d9ccb0');
    for (const x of [-length * 0.32, -length * 0.17, length * 0.17, length * 0.32]) b.at(x, EAVES + 2.6, front + 1.9, (c) => dormer(c, 1.9, 2.2, slate));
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

/** Rustication, giant pilasters between the windows, string courses and cornice of a stone front. */
function pilasters(b: B, length: number, axes: number): void {
  if (b.lod === 2) return;
  const step = length / axes, tone = '#d9ccb0';
  b.mat('limestone-smooth', tone);
  const line: Array<readonly [number, number]> = [[length / 2, 0], [-length / 2, 0]];
  for (const [y, s, p] of [[6.2, 0.9, 0], [16.2, 0.6, 1], [EAVES - 0.3, 1.5, 0]] as const) moulding(b, line, y, s, p ? [[0, 0], [0.14, 0.05], [0.14, 0.3], [0, 0.4]] : undefined, false);
  b.box(length, 1.1, 0.24, { z: 0, skip: 'k' });
  copies(b, spread(axes + 1, step).map((x) => ({ x, z: 0 })), (c) => {
    c.mat('limestone-smooth', tone).box(0.75, 9.2, 0.24, { y: 6.9, skip: 'bk' });
    if (!c.detail) return;
    c.box(0.95, 0.5, 0.34, { y: 15.7, skip: 'k' }).box(0.95, 0.4, 0.32, { y: 6.8, skip: 'k' }).box(0.6, 3.4, 0.18, { y: 16.7, skip: 'bk' });
    c.mat('ashlar-rough', '#b9a886');
    for (let i = 0; i < 8; i++) c.box(i % 2 ? 0.85 : 1.1, 0.55, 0.2, { y: 1.15 + i * 0.63, skip: 'k' });
  }, 12);
}
