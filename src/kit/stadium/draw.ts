/** Small shared shapes of the stadium kit: flat paint on the ground, beams, fences, lamp masts. */
import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Flat rectangle facing up, given by its edges. */
export function slab(b: ModelBuilderApi, x0: number, z0: number, x1: number, z1: number, y = 0.02): void {
  b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
}

/** Painted line on the ground from one point to another, `w` metres wide. */
export function line(b: ModelBuilderApi, ax: number, az: number, bx: number, bz: number, w = 0.12, y = 0.035): void {
  const l = Math.hypot(bx - ax, bz - az) || 1;
  const sx = (-(bz - az) / l) * (w / 2), sz = ((bx - ax) / l) * (w / 2);
  b.quad([ax + sx, y, az + sz], [bx + sx, y, bz + sz], [bx - sx, y, bz - sz], [ax - sx, y, az - sz]);
}

/** Flat ring sector round (cx, cz); angle 0 points to +x and grows towards -z. `r1` > `r0`. */
export function band(b: ModelBuilderApi, cx: number, cz: number, r0: number, r1: number, a0: number, a1: number, segments: number, y = 0.035): void {
  const n = b.detail ? segments : Math.max(2, Math.ceil(segments / 3));
  const p = (r: number, a: number): Vec3 => [cx + r * Math.cos(a), y, cz - r * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const s = a0 + ((a1 - a0) * i) / n, e = a0 + ((a1 - a0) * (i + 1)) / n;
    b.quad(p(r0, s), p(r1, s), p(r1, e), p(r0, e));
  }
}

/** Painted arc of a court or pitch. */
export function arc(b: ModelBuilderApi, cx: number, cz: number, r: number, a0: number, a1: number, w = 0.12, segments = 32): void {
  band(b, cx, cz, r - w / 2, r + w / 2, a0, a1, segments);
}

/** Rectangle outline painted on the ground, centred at (cx, cz). */
export function frameLines(b: ModelBuilderApi, cx: number, cz: number, w: number, d: number, lw = 0.12): void {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  line(b, x0 - lw / 2, z0, x1 + lw / 2, z0, lw);
  line(b, x0 - lw / 2, z1, x1 + lw / 2, z1, lw);
  line(b, x0, z0, x0, z1, lw);
  line(b, x1, z0, x1, z1, lw);
}

/** Thin straight member between two points (4 sides, open ends). */
export function beam(b: ModelBuilderApi, from: Vec3, to: Vec3, r = 0.08): void {
  b.tube([from, to], r, { segments: 4 });
}

export interface FenceOptions {
  h?: number;
  /** Distance of the posts. */
  post?: number;
  /** Distance of the thin wires; 0 = posts and rails only. */
  mesh?: number;
  /** Adds a collision wall (default true). */
  collide?: boolean;
  tint?: string;
}

/** Wire fence between two points on the ground: posts, rails, net of thin wires. */
export function fence(b: ModelBuilderApi, ax: number, az: number, bx: number, bz: number, opts: FenceOptions = {}): void {
  const { h = 4, post = 3, mesh = 0.5, collide = true, tint = '#3f5a46' } = opts;
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 0.1) return;
  b.at({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: Math.atan2(-(bz - az), bx - ax) }, () => {
    if (collide) b.collideBox(len, h, 0.1);
    if (b.lod === 2) return;
    b.mat('metal-painted', tint);
    const n = Math.max(1, Math.round(len / post));
    for (let i = 0; i <= n; i++) b.box(0.08, h, 0.08, { x: -len / 2 + (len * i) / n, skip: 'b' });
    b.box(len, 0.06, 0.06, { y: h - 0.06 });
    if (!b.detail) return;
    b.box(len, 0.06, 0.06, { y: h * 0.5 }).box(len, 0.2, 0.05, { skip: 'b' });
    if (mesh <= 0) return;
    const wire = (x0: number, y0: number, x1: number, y1: number): void => {
      const dx = y1 === y0 ? 0 : 0.006, dy = y1 === y0 ? 0.006 : 0;
      b.quad([x0 - dx, y0 - dy, 0], [x1 - dx, y1 - dy, 0], [x1 + dx, y1 + dy, 0], [x0 + dx, y0 + dy, 0]);
      b.quad([x0 + dx, y0 + dy, 0], [x1 + dx, y1 + dy, 0], [x1 - dx, y1 - dy, 0], [x0 - dx, y0 - dy, 0]);
    };
    const m = Math.round(len / mesh);
    for (let i = 1; i < m; i++) wire(-len / 2 + (len * i) / m, 0.2, -len / 2 + (len * i) / m, h);
    for (let y = mesh; y < h - 0.1; y += mesh) wire(-len / 2, y, len / 2, y);
  });
}

export interface MastOptions {
  h?: number;
  /** Lamps across and up in the head. */
  lamps?: readonly [number, number];
  /** Adds one real spot light (default true). */
  light?: boolean;
  intensity?: number;
  range?: number;
}

/** Floodlight mast at the origin; its lamps look to -Z and a little down. */
export function floodMast(b: ModelBuilderApi, opts: MastOptions = {}): void {
  const { h = 18, lamps = [3, 2], light = true, intensity = 600, range = h * 3.2 } = opts;
  const [nx, ny] = lamps, w = nx * 0.55, r = 0.06 + h * 0.006;
  b.mat('steel', '#a9b0b4').cylinder(r, h, { top: r * 0.6, segments: 8 }).collideCylinder(r, h);
  b.at({ y: h, rx: -0.45 }, () => {
    b.mat('metal-painted', '#4a5157').box(w + 0.2, ny * 0.45 + 0.15, 0.18, { y: -0.1 });
    b.mat('lamp');
    if (b.detail) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) b.box(0.45, 0.35, 0.08, { x: -w / 2 + 0.275 + i * 0.55, y: j * 0.45, z: -0.12, skip: 'k' });
    else b.box(w, ny * 0.45, 0.08, { y: 0, z: -0.12, skip: 'k' });
  });
  if (light) b.light([0, h, -0.6], { color: '#eef4ff', intensity, range, when: 'night', direction: [0, -0.8, -0.6], angle: 1.1 });
}
