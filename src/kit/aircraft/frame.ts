/** Hinges, sides and hidden parts: how an aircraft is put together from pieces that move. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { cross, dot, normalize } from '../model/helpers.ts';
import { decompose, point, type Mat } from '../model/matrix.ts';

export type Side = 1 | -1;
type Draw = (b: ModelBuilderApi) => void;

/** Draws as given for the right side (1), mirrored for the left side (-1). Unlike `mirrorX` the caller picks the side, so that nodes get names of their own. */
export function onSide(b: ModelBuilderApi, side: Side, fn: Draw): void {
  if (side > 0) fn(b);
  else b.at({ s: [-1, 1, 1] }, fn);
}

/** Both sides in turn. */
export function bothSides(fn: (side: Side, name: 'r' | 'l') => void): void {
  fn(1, 'r');
  fn(-1, 'l');
}

/** The point on the other side of the middle. */
export const across = (side: Side, [x, y, z]: Vec3): Vec3 => [x * side, y, z];

/**
 * Movable part drawn in the coordinates of the aircraft: `fn` draws where the part really is, the node sits at `pivot`.
 * `axis: 'x'` lays the local x axis along `along` (pointing right, a positive turn lowers what lies behind it), `'y'` the local y axis (pointing up).
 */
export function hinged(b: ModelBuilderApi, name: string, pivot: Vec3, axis: 'x' | 'y', along: Vec3, fn: Draw): void {
  const a = normalize(along);
  let x: Vec3, y: Vec3, z: Vec3;
  if (axis === 'x') {
    x = a[0] < 0 ? [-a[0], -a[1], -a[2]] : a;
    z = normalize(cross(x, Math.abs(x[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    y = cross(z, x);
  } else {
    y = a[1] < 0 ? [-a[0], -a[1], -a[2]] : a;
    x = normalize(cross(y, [0, 0, 1]));
    z = cross(x, y);
  }
  const out = decompose(Float64Array.of(...x, ...y, ...z, 0, 0, 0)).rotation;
  const back: Mat = Float64Array.of(x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2], 0, 0, 0);
  const home = decompose(back).rotation, from = point(back, -pivot[0], -pivot[1], -pivot[2]);
  b.at({ x: pivot[0], y: pivot[1], z: pivot[2], rx: out[0], ry: out[1], rz: out[2] }, (c) => {
    c.node(name, [0, 0, 0], (d) => {
      d.at({ x: from[0], y: from[1], z: from[2], rx: home[0], ry: home[1], rz: home[2] }, fn);
    });
  });
}

/**
 * Parts that only show while an engine runs (blur of a propeller, flame of a jet) are drawn this many times too small, inside the hub, so
 * that a parked aircraft looks right without any code. Set `node.scale` to it to show them; they end in `.blur` or `.flame`.
 */
export const HIDDEN_SCALE = 50;

/** Node with a part that stays hidden until somebody scales it by {@link HIDDEN_SCALE}. Left out from level 1 on. */
export function hidden(b: ModelBuilderApi, name: string, at: Vec3, fn: Draw): void {
  if (b.detail) b.node(name, at, (c) => c.at({ s: 1 / HIDDEN_SCALE }, fn));
}

/** Bar between two points with an oval section: wing strut, brace, leg. `w` = along the flight, `t` = across it. */
export function strut(b: ModelBuilderApi, from: Vec3, to: Vec3, w: number, t: number, opts: { taper?: number; segments?: number } = {}): void {
  const d = normalize([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
  // Long side of the section as close to the flight direction as the bar allows.
  const back = normalize([-d[0] * d[2], -d[1] * d[2], 1 - d[2] * d[2]]);
  const long: Vec3 = Math.abs(d[2]) > 0.98 ? [0, 1, 0] : back, flat = cross(d, long), k = opts.taper ?? 1;
  const n = b.lod === 0 ? (opts.segments ?? 10) : b.lod === 1 ? 6 : 4;
  const pos: number[] = [], idx: number[] = [], nor: number[] = [];
  for (const [end, s] of [[from, 1], [to, k]] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, [c, q] = [Math.cos(a), Math.sin(a)];
    const v = [0, 1, 2].map((j) => end[j]! + (long[j]! * c * w * s) / 2 + (flat[j]! * q * t * s) / 2);
    pos.push(...v);
    nor.push(...normalize([0, 1, 2].map((j) => (long[j]! * c) / w + (flat[j]! * q) / t) as unknown as Vec3));
  }
  const up = dot(cross(long, flat), d) > 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (up) idx.push(i, j, n + j, i, n + j, n + i);
    else idx.push(i, n + j, j, i, n + i, n + j);
  }
  b.mesh(pos, idx, { normals: nor });
}
