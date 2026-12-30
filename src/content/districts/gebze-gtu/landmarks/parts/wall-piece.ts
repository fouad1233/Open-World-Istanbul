/** One piece of the wall along the street, from pier to pier, with the pavement before it and what stands there. Lines and heights come from `make-wall.mjs`. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { roadSignBoard } from '@kit/props/street/signs.ts';
import { pictogram } from '@kit/props/street/pictograms.ts';
import { paintedKerb } from './along.ts';
import { fenceBay, pier } from './street-fence.ts';
import WALL from './wall.json' with { type: 'json' };

type Point = readonly number[];
/** Pavement of salmon-brown brick. */
const BRICKS = ['paving-interlock', '#b89c8d'] as const, WALK = 4.1;

export interface Piece {
  line: 'north' | 'south';
  /** Bays of the line that belong to it. */
  bays: readonly number[];
  /** Has a pier at its far end; every piece has one at its near end but the one at the forecourt. */
  first?: boolean;
  /** Draws what stands on the pavement or hangs on the fence. `at(s, out)` = point `s` metres from the start of the line and `out` metres before the wall, looking to the street. */
  extras?: (b: ModelBuilderApi, on: (s: number, out: number, fn: () => void) => void) => void;
}

/** The point of the map (metres from the gate) that is the origin of a piece: the middle between its ends. */
export function middleOf({ line, bays }: Piece): readonly [number, number] {
  const a = WALL[line][bays[0]!]![0]!, c = WALL[line][bays.at(-1)!]!.at(-1)!;
  return [(a[0]! + c[0]!) / 200, (a[1]! + c[1]!) / 200];
}

export function wallPiece(b: ModelBuilderApi, piece: Piece): void {
  const [mx, mz] = middleOf(piece), all = piece.bays.map((i) => WALL[piece.line][i]! as readonly Point[]), start = WALL[piece.line][0]![0]!;
  const near = all[0]![0]!, far = all.at(-1)!.at(-1)!, l = Math.hypot(far[0]! - near[0]!, far[1]! - near[1]!), d = [(far[0]! - near[0]!) / l, (far[1]! - near[1]!) / l] as const;
  // To the street: always the east.
  const e = piece.line === 'north' ? [-d[1], d[0]] as const : [d[1], -d[0]] as const, at = (p: Point): Vec3 => [p[0]! / 100 - mx, p[2]! / 100, p[1]! / 100 - mz], ry = Math.atan2(-e[0], -e[1]);
  // Seen from the street the south lies on the left; the line in the south runs the other way.
  for (const bay of all) fenceBay(b, piece.line === 'north' ? bay.map(at) : bay.map(at).reverse());
  for (const [i, bay] of all.entries()) for (const p of [i || piece.first ? null : bay[0]!, bay.at(-1)!]) if (p) {
    const [x, y, z] = at(p);
    b.at({ x: x + e[0] * 0.1, y, z: z + e[1] * 0.1, ry }, () => pier(b));
  }
  if (b.lod === 2) return;
  b.mat(...BRICKS);
  for (const bay of all) for (let i = 1; i < bay.length; i++) {
    const [p, q] = [bay[i - 1]!, bay[i]!], [a, c] = [at(p), at(q)], out = (v: Vec3, w: Point): Vec3 => [v[0] + e[0] * WALK, w[3]! / 100 + 0.045, v[2] + e[1] * WALK], up = (v: Vec3): Vec3 => [v[0], v[1] + 0.045, v[2]];
    const mid = (v: Vec3, w: Point): Vec3 => [v[0] + (e[0] * WALK) / 2, w[4]! / 100 + 0.05, v[2] + (e[1] * WALK) / 2];
    for (const [m, n, o, r] of [[up(a), mid(a, p), mid(c, q), up(c)], [mid(a, p), out(a, p), out(c, q), mid(c, q)]] as const) piece.line === 'north' ? b.quad(m, n, o, r) : b.quad(n, m, r, o);
  }
  const points = all.flat();
  piece.extras?.(b, (s, out, fn) => {
    const x = start[0]! / 100 + d[0] * s - mx, z = start[1]! / 100 + d[1] * s - mz, near = points.reduce((m, p) => (Math.hypot(at(p)[0] - x, at(p)[2] - z) < Math.hypot(at(m)[0] - x, at(m)[2] - z) ? p : m));
    b.at({ x: x + e[0] * out, y: (near[2]! + (near[3]! - near[2]!) * Math.max(0, out / WALK)) / 100 + 0.03, z: z + e[1] * out, ry }, fn);
  });
}

/** Corner of the pavement at the forecourt: ribbed salmon tiles behind a painted kerb, for the piece of the wall that begins there. */
export function corner(b: ModelBuilderApi, piece: Piece): void {
  const [mx, mz] = middleOf(piece), front = WALL.corner.map((p): Vec3 => [p[0]! / 100 - mx, p[2]! / 100 + 0.02, p[1]! / 100 - mz]), rear = WALL.corner.map((p): Vec3 => [p[3]! / 100 - mx, p[5]! / 100 + 0.05, p[4]! / 100 - mz]);
  if (b.lod === 2) return;
  b.mat('paving-slab', '#cf9b8c');
  for (let i = 1; i < front.length; i++) {
    const [p, q, r, s] = [front[i - 1]!, front[i]!, rear[i]!, rear[i - 1]!];
    b.quad([s[0], s[1], s[2]], [p[0], p[1] + 0.1, p[2]], [q[0], q[1] + 0.1, q[2]], [r[0], r[1], r[2]]);
  }
  paintedKerb(b, [...front].reverse());
}

/** Light plastic cabinet of the power company, narrow side to the wall; `tags` = scribbles of our own. */
export function cabinet(b: ModelBuilderApi, tags = false): void {
  b.collideBox(0.42, 1.25, 0.32);
  b.mat('plastic', '#cdc8bd').box(0.42, 1.21, 0.32, { bevel: b.detail ? 0.012 : 0 }).box(0.46, 0.05, 0.36, { y: 1.2, bevel: b.detail ? 0.012 : 0 });
  if (!b.detail) return;
  b.mat('plastic', '#8f8b82').box(0.424, 0.008, 0.324, { y: 0.36 }).box(0.03, 0.09, 0.012, { x: 0.15, y: 0.75, z: -0.163 });
  const line = (tint: string, pts: ReadonlyArray<readonly [number, number]>, z: number): void => void b.mat('plastic', tint).tube(pts.map(([x, y]): Vec3 => [x, y, z]), 0.007, { segments: 3 });
  if (tags) for (const z of [-0.158, 0.158]) {
    line('#b8433a', [[-0.12, 1.02], [0.05, 1.05], [-0.09, 0.93], [0.1, 0.9]], z), line('#b8433a', [[-0.1, 0.82], [0, 0.7], [0.1, 0.83], [0.02, 0.6], [-0.08, 0.62]], z), line('#3d7f62', [[-0.14, 1.12], [-0.02, 1.16], [0.03, 1.09], [0.13, 1.15]], z), line('#4a6da8', [[-0.13, 0.5], [-0.02, 0.56], [0.05, 0.47]], z);
  } else b.mat('plastic', '#2f6db0').box(0.1, 0.07, 0.004, { x: 0.1, y: 1.08, z: -0.161 });
}

/** Blue square with walkers in a frame of signal yellow, 0.7 m, as before crossings of a school road. */
export function crossingSign(b: ModelBuilderApi): void {
  b.mat('metal-painted', '#8f9599').cylinder(0.032, 2.75, { segments: 8 }).collideCylinder(0.05, 2.5);
  b.at(0, 2.42, -0.045, () => {
    b.mat('plastic', '#d9e021').box(0.76, 0.76, 0.012, { y: -0.38, z: 0.014 });
    roadSignBoard(b, 'crossing', 0.37);
  });
}

/** Post of the bus stop: board with the name of the stop on both sides. */
export function busPost(b: ModelBuilderApi): void {
  b.mat('metal-painted', '#a3a8ab').cylinder(0.035, 3.1, { segments: 8 }).collideCylinder(0.05, 2.8);
  for (const r of [0, Math.PI]) b.at({ y: 2.3, ry: r, x: 0.27 * (r ? 1 : -1) }, () => {
    b.mat('metal-painted', '#2b3f94').box(0.48, 0.78, 0.02, { z: -0.004 }).mat('plastic', '#f1f1ee').box(0.46, 0.5, 0.004, { y: 0.1, z: -0.015 });
    if (!b.detail) return;
    b.mat('plastic', '#2b3f94').box(0.16, 0.15, 0.003, { y: 0.42, z: -0.018 }).mat('plastic', '#ffffff');
    pictogram(b, 'bus', 0.12, 0, 0.495, -0.021);
    b.sign('GEBZE TEKNİK\nÜNİVERSİTESİ', 0.42, 0.16, { y: 0.22, z: -0.019, background: '#f1f1ee', color: '#b3202a', glow: 0 });
  });
}

/** Tarpaulin on the fence, `w` x `h`, lower edge at the origin: blank sky and sand, or white with lines of text. */
export function tarpaulin(b: ModelBuilderApi, w: number, h: number, text?: string): void {
  b.mat('canvas-awning', text ? '#ecebe6' : '#e9e6d8').box(w, h, 0.012, { z: -0.01 });
  if (!b.detail) return;
  if (!text) {
    b.mat('canvas-awning', '#e6c87a').box(w * 0.98, h * 0.2, 0.004, { y: 0.02, z: -0.018 }).mat('canvas-awning', '#aab6be').box(w * 0.98, h * 0.16, 0.004, { y: h * 0.82, z: -0.018 });
    for (const [x, y, s] of [[-0.2, 0.55, 0.3], [0.15, 0.62, 0.22], [0.3, 0.45, 0.16]] as const) b.mat('canvas-awning', '#c3cbc9').box(w * s, h * 0.1, 0.004, { x: x * w, y: y * h, z: -0.018 });
    return;
  }
  b.sign(text, w * 0.8, h * 0.44, { y: h * 0.08, z: -0.02, background: '#ecebe6', color: '#4b4f58', glow: 0 });
  b.mat('plastic', '#c93a30');
  for (const s of [-1, 1]) for (const k of [-1, 1]) b.at({ x: s * w * 0.3, y: h * 0.76, z: -0.02, rz: k * 0.7 }, () => b.box(0.34, 0.06, 0.004, { x: 0.13 * -1, y: -0.03 }));
}
