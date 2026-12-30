/** Steel along the roads and over the bridges of the campus: guard rails with round bars, the fence of the railway, lamps with a bent arm, orange posts. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { rightOf } from './along.ts';

const STEEL = '#2f3134', GALVANISED = '#8d9498';
const raise = (p: Vec3, y: number): Vec3 => [p[0], p[1] + y, p[2]];

/** Dark guard rail on a kerb: flat posts, one thick bar on top and four thin ones, both ends bent down to the ground. */
export function barRail(b: ModelBuilderApi, foot: readonly Vec3[]): void {
  if (b.lod === 2) return;
  const bars: ReadonlyArray<readonly [number, number]> = b.detail ? [[0.92, 0.052], [0.71, 0.024], [0.55, 0.024], [0.39, 0.024], [0.23, 0.024]] : [[0.92, 0.06], [0.5, 0.04]], first = foot[0]!, last = foot[foot.length - 1]!, r = rightOf(foot);
  b.mat('metal-painted', STEEL);
  for (const [y, t] of bars) b.tube(foot.map((p) => raise(p, y)), t, { segments: t > 0.05 && b.detail ? 8 : 5 });
  if (b.detail) for (const [p, k] of [[first, -1], [last, 1]] as const) {
    const [x, z] = [-r[0]![1] * -k, r[0]![0] * -k], at = (d: number, y: number): Vec3 => [p[0] + x * d, p[1] + y, p[2] + z * d];
    b.tube([at(0, 0.92), at(0.24, 0.86), at(0.42, 0.62), at(0.5, 0.3), at(0.52, 0)], 0.04, { segments: 7 });
  }
  b.along(foot, 2, (c) => { c.mat('metal-painted', STEEL).box(0.02, 0.96, 0.15); if (c.detail) c.box(0.12, 0.015, 0.2); });
  for (let i = 1; i < foot.length; i++) {
    const [p, q] = [foot[i - 1]!, foot[i]!];
    b.collideBox(0.12, 1.05 + Math.abs(q[1] - p[1]), Math.hypot(q[0] - p[0], q[2] - p[2]), { x: (p[0] + q[0]) / 2, y: Math.min(p[1], q[1]), z: (p[2] + q[2]) / 2, ry: Math.atan2(q[0] - p[0], q[2] - p[2]) });
  }
}

/** Fence of wire mesh between posts on top of a wall, `length` along x, middle at the origin. */
export function meshFence(b: ModelBuilderApi, length: number, h = 1.65): void {
  if (b.lod === 2) return;
  const n = Math.round(length / 2.5), step = length / n;
  b.mat('metal-painted', '#3a4240');
  for (let i = 0; i <= n; i++) b.box(0.07, h, 0.09, { x: -length / 2 + i * step });
  for (const y of [h - 0.05, h * 0.53, 0.06]) b.box(length, 0.04, 0.035, { y });
  if (b.detail) for (let i = 0; i < n; i++) b.lattice(step - 0.08, h - 0.12, { pattern: 'grid', step: [0.16, 0.26], bar: 0.007, depth: 0.004, x: -length / 2 + (i + 0.5) * step, y: 0.08 });
}

/** Iron railing of the stream bridge along x: flat bars that stand upright, a flat handrail; foot at y = 0. */
export function flatRail(b: ModelBuilderApi, length: number): void {
  if (b.lod === 2) return void b.mat('metal-painted', '#2b2d30').box(length, 0.06, 0.08, { y: 0.95 }).box(0.09, 0.98, 0.09, { x: -length / 2 }).box(0.09, 0.98, 0.09, { x: length / 2 });
  const n = Math.round(length / 2.35), step = length / n, fields = b.detail ? 13 : 0;
  b.mat('metal-painted', '#2b2d30').box(length + 0.1, 0.035, 0.1, { y: 0.98 }).box(length, 0.05, 0.03, { y: 0.15 });
  for (let i = 0; i <= n; i++) b.box(0.09, 0.98, 0.09, { x: -length / 2 + i * step });
  for (let i = 0; i < n * fields; i++) if ((i + 0.5) % fields > 0.4) b.box(0.05, 0.8, 0.012, { x: -length / 2 + ((i + 0.5) * step) / fields, y: 0.18, skip: 'tb' });
  b.collideBox(length, 1.05, 0.12);
}

/** Black cast bollard with a white band. */
export function ringBollard(b: ModelBuilderApi): void {
  const n = b.detail ? 8 : 5;
  b.mat('metal-painted', '#232427').cylinder(0.15, 0.06, { segments: n, top: 0.14 }).cylinder(0.115, 0.5, { y: 0.06, top: 0.075, segments: n, caps: false }).cylinder(0.075, 0.06, { y: 0.66, segments: n }).sphere(0.062, { y: 0.7, segments: n });
  b.mat('metal-painted', '#dcdad4').cylinder(0.079, 0.1, { y: 0.54, top: 0.072, segments: n, caps: false });
}

/** Street lamp of galvanised steel, its bent arm to -Z. */
export function bentLamp(b: ModelBuilderApi, h = 8.2): void {
  b.mat('metal-painted', GALVANISED);
  if (b.lod === 2) return void b.box(0.12, h, 0.12);
  b.tube([[0, 0, 0], [0, h - 1.5, 0]], 0.07, { segments: b.detail ? 8 : 4 }).tube([[0, h - 1.5, 0], [0, h - 0.7, -0.1], [0, h - 0.2, -0.42], [0, h, -0.95], [0, h + 0.03, -1.5]], 0.042, { segments: b.detail ? 7 : 4 });
  b.box(0.24, 0.09, 0.62, { y: h - 0.02, z: -1.72 }).mat('lamp', '#fff3dc').box(0.18, 0.012, 0.44, { y: h - 0.03, z: -1.74, skip: 't' });
  b.collideCylinder(0.09, 3).light([0, h - 0.1, -1.8], { color: '#ffe6c0', intensity: 260, range: 22, when: 'night' });
}

/** Bendy post between two lanes: orange with bands of white; one that a bus has met leans. */
export function lanePosts(b: ModelBuilderApi, places: readonly Vec3[]): void {
  if (b.lod === 2) return;
  places.forEach(([x, y, z], i) => b.at({ x, y, z, rz: i % 9 === 4 ? 0.3 : 0, rx: i % 7 === 5 ? -0.16 : 0 }, (c) => {
    const n = c.detail ? 8 : 4;
    c.mat('plastic', '#c94f1d').cylinder(0.042, 0.72, { segments: n });
    if (!c.detail) return;
    c.cylinder(0.11, 0.035, { segments: 8, top: 0.07 }).mat('plastic', '#dedbd2').cylinder(0.0435, 0.09, { y: 0.52, segments: n, caps: false }).cylinder(0.0435, 0.07, { y: 0.4, segments: n, caps: false }).mat('rubber').cylinder(0.044, 0.025, { y: 0.69, segments: n });
  }));
}
