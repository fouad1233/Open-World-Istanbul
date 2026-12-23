import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

/** Turns the flat drawing plane of `face`, `disc` and `stroke` towards the reader: u runs to his right, v up, `z` towards -Z is nearer. */
const at = (u: number, v: number, z: number): Vec3 => [-u, v, z];

/** Upright rectangle that looks to -Z, given by its middle and its lower edge. */
export function face(b: ModelBuilderApi, u: number, v: number, w: number, h: number, z: number): void {
  b.quad(at(u - w / 2, v, z), at(u + w / 2, v, z), at(u + w / 2, v + h, z), at(u - w / 2, v + h, z));
}

/** Flat outline that looks to -Z; `[right, up]` for the reader, counter-clockwise. */
export function shape(b: ModelBuilderApi, outline: readonly Vec2[], z: number): void {
  b.polygon(outline.map(([u, v]) => at(u, v, z)));
}

/** Regular polygon with `n` corners round (u, v); `turn` = angle of the first corner. */
export function ngon(n: number, r: number, turn = 0, u = 0, v = 0): Vec2[] {
  return Array.from({ length: n }, (_, i) => [u + r * Math.cos(turn + (i * Math.PI * 2) / n), v + r * Math.sin(turn + (i * Math.PI * 2) / n)]);
}

/** Flat round plate that looks to -Z. */
export function disc(b: ModelBuilderApi, u: number, v: number, r: number, z: number, n = 20): void {
  shape(b, ngon(n, r, 0, u, v), z);
}

/** Flat line of constant width, for arrows and pictograms. */
export function stroke(b: ModelBuilderApi, points: readonly Vec2[], width: number, z: number): void {
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1]!, points[i]!], [du, dv] = [q[0] - p[0], q[1] - p[1]], k = width / 2 / (Math.hypot(du, dv) || 1);
    const [a, c] = [du * k, dv * k];
    b.quad(at(p[0] - a + c, p[1] - c - a, z), at(q[0] + a + c, q[1] + c - a, z), at(q[0] + a - c, q[1] + c + a, z), at(p[0] - a - c, p[1] - c + a, z));
  }
}

/** Plate of an outline with thickness; its front lies at `z` and looks to -Z. */
export function plate(b: ModelBuilderApi, outline: readonly Vec2[], z: number, thickness: number): void {
  const ring = outline.map(([u, v]): Vec2 => [-u, v]);
  b.at(0, 0, z, () => b.loft([{ z: 0, outline: ring }, { z: thickness, outline: ring }], { smooth: false }));
}

/** Round bar with few sides. */
export function rod(b: ModelBuilderApi, path: readonly Vec3[], r: number, segments = 6): void {
  b.tube(path, r, { segments: b.detail ? segments : 4 });
}

/** Square bar from the ground or from `y` up. */
export function leg(b: ModelBuilderApi, x: number, z: number, h: number, size: number, y = 0): void {
  b.box(size, h, size, { x, y, z, skip: y ? '' : 'b' });
}

/** Stand-in of the whole thing on the horizon. Returns true at LOD 2, when nothing else has to be drawn. */
export function far(b: ModelBuilderApi, mat: string, tint: string | undefined, w: number, h: number, d: number, y = 0): boolean {
  if (b.lod < 2) return false;
  b.mat(mat, tint).box(w, h, d, { y, skip: 'b' });
  return true;
}

/** A closed curve in x, z at height y, counter-clockwise seen from above. */
export function circle(r: number, n: number, y = 0): Vec3[] {
  return Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * Math.PI * 2), y, -r * Math.sin((i / n) * Math.PI * 2)]);
}

/** `n` points of a curve, `t` from 0 to 1. */
export function curve(n: number, at: (t: number) => Vec3): Vec3[] {
  return Array.from({ length: n }, (_, i) => at(i / (n - 1)));
}

/** Deterministic choice for props that come in several colours. */
export function pick<T>(list: readonly T[], seed: number): T {
  return list[Math.abs(Math.floor(seed)) % list.length]!;
}

export const GALVANISED = '#9aa1a5';
export const ANTHRACITE = '#3b4045';
/** Dark green of the municipal benches, bins and railings. */
export const PARK_GREEN = '#26483a';

const NAMES = new WeakMap<ModelBuilderApi, Map<string, number>>();

/** Node names must be unique in a model: the first `signal` keeps its name, further ones become `signal2`, `signal3`... */
export function freeName(b: ModelBuilderApi, name: string): string {
  const used = NAMES.get(b) ?? new Map<string, number>();
  NAMES.set(b, used);
  const n = (used.get(name) ?? 0) + 1;
  used.set(name, n);
  return n > 1 ? `${name}${n}` : name;
}
