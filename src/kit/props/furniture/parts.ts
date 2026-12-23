import type { AnimationId, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { SpotKind } from '@contracts/ext/spots.ts';
import type { PropDef } from '../types.ts';
import { freeName } from '../street/shapes.ts';

export { circle, disc, freeName, pick, rod, shape } from '../street/shapes.ts';

export type B = ModelBuilderApi;
export type Spot = NonNullable<PropDef['spots']>[number];
/** `[material, tint, width, height, depth, x, y, z]` */
export type Block = readonly [mat: string, tint: string | undefined, w: number, h: number, d: number, x?: number, y?: number, z?: number];

/** Even random numbers 0..1 from a seed: the same prop looks the same in every room. */
export function dice(seed: number): () => number {
  let s = (Math.imul(seed + 1, 2654435761) ^ 0x5bf03635) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Plain blocks instead of the real thing: all of them at LOD 1, only the first at LOD 2. Returns true when nothing else has to be drawn. */
export function plain(b: B, ...blocks: readonly Block[]): boolean {
  if (b.detail) return false;
  for (const [mat, tint, w, h, d, x = 0, y = 0, z = 0] of b.lod === 2 ? blocks.slice(0, 1) : blocks) b.mat(mat, tint).box(w, h, d, { x, y, z });
  return true;
}

/** Board with a fine edge. */
export function board(b: B, w: number, h: number, d: number, x = 0, y = 0, z = 0, bevel = 0.004): void {
  b.box(w, h, d, { x, y, z, bevel: Math.min(bevel, w / 3, h / 3, d / 3) });
}

/** Four square legs under a w x d top, or round ones with `round`. */
export function legs(b: B, w: number, d: number, h: number, size = 0.04, o: { y?: number; round?: boolean; splay?: number } = {}): void {
  const { y = 0, round = false, splay = 0 } = o;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const px = x * (w - size) / 2, pz = z * (d - size) / 2;
    if (splay) b.tube([[px + x * splay, y, pz + z * splay], [px, y + h, pz]], size / 2, { segments: 6 });
    else if (round) b.cylinder(size / 2, h, { x: px, y, z: pz, segments: 8 });
    else b.box(size, h, size, { x: px, y, z: pz, skip: 't' });
  }
}

/** Open box: floor, back and sides of thickness `t`, looking to -Z; `top` closes it. */
export function shell(b: B, w: number, h: number, d: number, t = 0.02, o: { y?: number; z?: number; top?: boolean } = {}): void {
  const { y = 0, z = 0, top = true } = o;
  for (const s of [-1, 1]) b.box(t, h, d, { x: s * (w - t) / 2, y, z });
  b.box(w - 2 * t, h, t, { y, z: z + (d - t) / 2 }).box(w - 2 * t, t, d - t, { y, z: z - t / 2 });
  if (top) b.box(w - 2 * t, t, d - t, { y: y + h - t, z: z - t / 2 });
}

/** Bar handle that stands off a front at `z`; `up` puts it upright. */
export function handle(b: B, len: number, x: number, y: number, z: number, up = false): void {
  if (!b.detail) return;
  b.mat('metal-painted', '#c2c7ca').box(up ? 0.012 : len, up ? len : 0.012, 0.012, { x, y: up ? y - len / 2 : y, z: z - 0.026 });
  for (const s of [-1, 1]) b.box(0.01, 0.01, 0.022, { x: up ? x : x + s * (len / 2 - 0.012), y: up ? y + s * (len / 2 - 0.014) : y, z: z - 0.011 });
}

export interface FrontOptions {
  mat?: string;
  tint?: string;
  y?: number;
  z?: number;
  /** Rows of drawers instead of doors. */
  rows?: number;
  handle?: 'bar' | 'knob' | 'none';
  /** Raised frame round the field. */
  frame?: boolean;
}

/** Row of `n` cupboard doors, or `rows` drawers above each other, on a dark ground; their faces lie at `z` and look to -Z. */
export function fronts(b: B, w: number, h: number, n: number, o: FrontOptions = {}): void {
  const { mat = 'white', tint, y = 0, z = 0, rows = 1, handle: grip = 'bar', frame = false } = o;
  const pw = w / n, ph = h / rows;
  b.mat('black').box(w - 0.004, h - 0.004, 0.002, { y: y + 0.002, z: z + 0.021, skip: 'tblrk' });
  for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) {
    const x = -w / 2 + pw * (i + 0.5), py = y + r * ph + 0.002;
    b.mat(mat, tint).box(pw - 0.005, ph - 0.005, 0.02, { x, y: py, z: z + 0.01, bevel: 0.003, skip: 'k' });
    if (frame) for (const [fw, fh, fx, fy] of [[pw - 0.03, 0.05, 0, 0.012], [pw - 0.03, 0.05, 0, ph - 0.067], [0.05, ph - 0.03, pw / 2 - 0.04, 0.012], [0.05, ph - 0.03, 0.04 - pw / 2, 0.012]] as const) b.box(fw, fh, 0.008, { x: x + fx, y: py + fy, z: z - 0.004, skip: 'k' });
    if (grip === 'none') continue;
    const inner = n > 1 && i % 2 === 0 ? 1 : -1, tall = rows === 1;
    const hx = tall ? x + inner * (pw / 2 - 0.045) : x, hy = tall ? (y > 1 ? py + 0.12 : py + ph - 0.13) : py + ph * 0.62;
    if (grip === 'bar') handle(b, tall ? 0.13 : Math.min(0.16, pw * 0.4), hx, hy, z, tall);
    else b.mat('brass').sphere(0.013, { x: hx, y: hy, z: z - 0.014, segments: 8 });
  }
}

/** Part that turns or slides, under a name that is free in the model: `door`, `door2`... Drawn in the frame of its pivot. */
export function moving(b: B, name: string, pivot: Vec3, fn: (b: B) => void): void {
  b.node(freeName(b, name), pivot, fn);
}

/** Flat rectangle that looks to -Z; `x` is its middle, `y` its lower edge. */
export function panel(b: B, w: number, h: number, x: number, y: number, z: number): void {
  b.quad([x + w / 2, y, z], [x - w / 2, y, z], [x - w / 2, y + h, z], [x + w / 2, y + h, z]);
}

/** Flat rectangle that lies on something and looks up. */
export function flat(b: B, w: number, d: number, x: number, y: number, z: number): void {
  b.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]);
}

/** Turned body with few sides. */
export function turned(b: B, profile: readonly Vec2[], x = 0, y = 0, z = 0, segments = 12): void {
  b.lathe(profile, { x, y, z, segments });
}

export const seat = (x: number, y: number, z: number, yaw = 0, pose: AnimationId = 'sit'): Spot => ({ position: [x, y, z], yaw, pose });
/** Somebody who stands before the prop and works on it; `z` is negative, he looks to +Z. */
export const stand = (kind: SpotKind, z: number, pose: AnimationId = 'idle', x = 0): Spot => ({ position: [x, 0, z], yaw: Math.PI, pose, kind });
/** The one who serves, behind the counter. */
export const behind = (z: number, x = 0, pose: AnimationId = 'sell'): Spot => ({ position: [x, 0, z], yaw: 0, pose, kind: 'serve' });
