/** Small things of the lawns behind the gate; others may use them as well. Everything stands on y = 0 and looks to -Z. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { SeededRng } from '@core';
import type { Skin } from './front.ts';

const WHITE: Skin = ['wood-painted', '#eeece6'], RUST_BROWN: Skin = ['metal-painted', '#6b3a24'];

/** Low white lamp of the walks: a square post whose head reaches over the edge of the way (-Z) like a small roof. `old` heads have a second cap. */
export function pathLamp(b: ModelBuilderApi, old = false): void {
  b.collideBox(0.13, 0.95, 0.13);
  b.mat(...WHITE).box(0.12, 0.95, 0.12);
  if (b.lod === 2) return;
  const head = (y: number, h: number, l: number, w: number, z: number): void => {
    // Hipped at the tip: the end and both flanks lean in.
    const [t, k] = [w / 2, 0.05];
    b.at(0, y, z, () => b.loft([{ z: -l, outline: [[-t, 0], [t, 0], [t, h * 0.3], [-t, h * 0.3]] }, { z: -l + h, outline: [[-t, 0], [t, 0], [t - k * 0.4, h], [-t + k * 0.4, h]] }, { z: 0.07, outline: [[-t, 0], [t, 0], [t - k * 0.4, h], [-t + k * 0.4, h]] }], { smooth: false }));
  };
  head(0.84, 0.12, 0.42, 0.17, 0);
  if (old) head(0.95, 0.1, 0.33, 0.15, 0);
  if (b.detail) b.mat('lamp', '#fff3d8').box(0.1, 0.01, 0.2, { y: 0.833, z: -0.22 });
  b.light([0, 0.8, -0.25], { color: '#ffe9c0', intensity: 14, range: 5, when: 'night' });
}

/** Bench of short cross slats, bent down at the front, between two feet of brownish concrete that stand higher than the seat. Long side along x. */
export function slatBench(b: ModelBuilderApi, w = 2): void {
  b.collideBox(w + 0.3, 0.5, 0.55);
  if (b.lod === 2) return;
  b.mat('concrete', '#a07c68');
  for (const s of [-1, 1]) b.at(s * (w / 2 + 0.07), 0, 0, () => b.extrude([[-0.07, -0.27], [0.07, -0.27], [0.07, 0.27], [-0.07, 0.27]], 0.56, { taper: 0.55 }));
  b.mat('wood-dark', '#5a4336');
  const n = b.detail ? Math.round(w / 0.1) : 1, step = w / n;
  for (let i = 0; i < n; i++) b.box(step - (b.detail ? 0.014 : 0), 0.045, 0.4, { x: -w / 2 + step * (i + 0.5), y: 0.4, bevel: b.detail ? 0.012 : 0 });
  if (b.detail) for (let i = 0; i < n; i++) for (const s of [-1, 1]) b.at({ x: -w / 2 + step * (i + 0.5), y: 0.345, z: s * 0.2, rx: s * 0.5 }, () => b.box(step - 0.014, 0.085, 0.045));
  b.box(w + 0.02, 0.05, 0.06, { y: 0.345 });
  b.anchor('sit.1', [-w / 4, 0.45, 0], 0).anchor('sit.2', [w / 4, 0.45, 0], 0);
}

/** Two green bins with a red one under a small brown roof between them. */
export function binTrio(b: ModelBuilderApi): void {
  b.collideBox(1.5, 1, 0.5);
  for (const s of [-1, 1]) {
    b.mat('plastic', '#1d6a52').box(0.4, 0.86, 0.42, { x: s * 0.52, taper: 1.12 }).mat('plastic', '#17513f').box(0.5, 0.07, 0.52, { x: s * 0.52, y: 0.86, bevel: b.detail ? 0.015 : 0 });
    if (b.detail) b.mat('plastic', '#eceee9').box(0.3, 0.34, 0.006, { x: s * 0.52, y: 0.46, z: -0.236 }).mat('plastic', '#1d6a52').box(0.12, 0.05, 0.004, { x: s * 0.52, y: 0.62, z: -0.241 });
  }
  b.mat('plastic', '#9c2438').box(0.36, 0.7, 0.34, { y: 0.06 });
  b.mat('wood-dark', '#7c4a30');
  for (const s of [-1, 1]) b.box(0.06, 1.02, 0.36, { x: s * 0.22 });
  b.at({ y: 0.98, rx: Math.PI / 2, z: -0.2 }, () => b.cylinder(0.25, 0.4, { segments: b.detail ? 14 : 6, start: -Math.PI / 2, sweep: Math.PI }));
}

/** Slanting board with a plan of the campus on one brown post, for somebody who stands before it. The plan is our own sketch. */
export function mapBoard(b: ModelBuilderApi): void {
  b.collideBox(1.1, 1.15, 0.3);
  b.mat(...RUST_BROWN).box(0.24, 0.95, 0.12);
  b.at({ y: 0.98, rx: -0.62 }, () => {
    b.box(1.16, 0.05, 0.86, { y: -0.03 }).mat('plastic', '#f0efea').box(1.08, 0.012, 0.78, { y: 0.02 });
    if (!b.detail) return;
    // The two halves of the campus with the railway between them.
    const land = (tint: string, p: ReadonlyArray<readonly [number, number]>): void => void b.mat('plastic', tint).extrude(p, 0.006, { y: 0.03 });
    land('#55616c', [[0.42, -0.02], [0.18, 0.12], [-0.12, 0.2], [-0.2, 0.06], [0.1, -0.14], [0.36, -0.12]]);
    land('#6a7680', [[-0.02, -0.16], [-0.24, 0.02], [-0.44, 0.02], [-0.4, -0.12], [-0.1, -0.26]]);
    for (let i = 0; i < 16; i++) b.mat('plastic', '#d9dcdd').box(0.05, 0.004, 0.03, { x: 0.3 - (i % 8) * 0.09, y: 0.0365, z: i < 8 ? 0 : -0.1 + (i % 3) * 0.03, ry: 0.5 });
    b.at({ x: 0.3, y: 0.027, z: -0.3, rx: Math.PI / 2 }, () => b.sign('GEBZE TEKNİK ÜNİVERSİTESİ', 0.42, 0.06, { background: '#f0efea', color: '#30353b', glow: 0 }));
  });
}

/** Large upright notice board: a white sheet in a grey frame on a dark foot, on both sides. */
export function noticePanel(b: ModelBuilderApi): void {
  b.collideBox(1.4, 2.3, 0.22);
  b.mat('metal-painted', '#4c545c').box(1.36, 0.42, 0.2).mat('metal-painted', '#8d959b').box(1.4, 1.92, 0.16, { y: 0.42, bevel: b.detail ? 0.015 : 0 });
  if (b.lod < 2) for (const s of [-1, 1]) b.mat('plastic', '#eef0f0').box(1.2, 1.7, 0.008, { y: 0.53, z: s * 0.082 });
}

/** Round tapered wood through `path`, a little lumpy; the first ring is the wide foot when `flare` is given. */
export function stem(b: ModelBuilderApi, path: readonly Vec3[], r0: number, r1: number, sides: number, flare = 0): void {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [], last = path.length - 1;
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)]!, c = path[Math.min(last, i + 1)]!, l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) || 1, d = [(c[0] - a[0]) / l, (c[1] - a[1]) / l, (c[2] - a[2]) / l] as const;
    // Two directions across the way: the first lies level or, on upright pieces, near x.
    const k = Math.hypot(d[1], d[0]) || 1, u = [d[1] / k, -d[0] / k, 0] as const, v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]] as const;
    for (let j = 0; j <= sides; j++) {
      const t = (j / sides) * Math.PI * 2, r = (r0 + ((r1 - r0) * i) / last) * (i ? 1 : 1 + flare) * (1 + 0.1 * Math.sin(t * 3 + i * 1.7)), [cos, sin] = [Math.cos(t) * r, Math.sin(t) * r];
      positions.push(p[0] + u[0] * cos + v[0] * sin, p[1] + u[1] * cos + v[1] * sin, p[2] + u[2] * cos + v[2] * sin);
      uvs.push((j / sides) * Math.max(1, Math.round(r0 * 6)), p[1]);
      if (i && j < sides) {
        const q = i * (sides + 1) + j, e = q - sides - 1;
        indices.push(e, e + 1, q + 1, e, q + 1, q);
      }
    }
  });
  b.mesh(positions, indices, { uvs, smooth: true });
}

/** Plane tree cut back to its trunk. `branches` = stubs: height of the fork, direction, reach, rise. */
export function cutPlane(b: ModelBuilderApi, o: { h: number; r: number; lean?: number; seed: number; branches: ReadonlyArray<readonly [y: number, yaw: number, reach: number, rise: number]> }): void {
  const { h, r, lean = 0, seed, branches } = o, rng = new SeededRng(seed), n = b.lod === 0 ? 9 : 4, at = (y: number): Vec3 => [lean * (y / h) ** 1.4 + Math.sin(y * 1.1 + seed) * 0.05, y, Math.sin(y * 0.8 + seed) * 0.06];
  b.mat('bark-plane', '#cdbfa6').collideCylinder(r, 2.5);
  stem(b, [[0, -0.4, 0], ...Array.from({ length: n }, (_, i) => at(0.15 + ((h - 0.15) * i) / (n - 1)))], r, r * 0.62, b.lod === 0 ? 12 : 6, 0.5);
  for (const [y, yaw, reach, rise] of branches) {
    const p = at(y), q: Vec3 = [p[0] + Math.cos(yaw) * reach, y + rise, p[2] + Math.sin(yaw) * reach], mid: Vec3 = [p[0] + Math.cos(yaw) * reach * 0.75, y + rise * 0.3, p[2] + Math.sin(yaw) * reach * 0.75], k = r * 0.55;
    stem(b, [p, mid, q], k, k * 0.72, b.lod === 0 ? 9 : 5);
    // Knob where years of cutting closed over.
    b.sphere(k * 0.86, { x: q[0], y: q[1] - k * 0.6, z: q[2], segments: 9 });
  }
  const top = at(h);
  b.sphere(r * 0.66, { x: top[0], y: top[1] - r * 0.6, z: top[2], segments: 9 });
  if (b.detail) for (let i = 0; i < 7; i++) {
    const y = rng.range(1.5, h * 0.95), p = at(y), a = rng.range(0, 6.28);
    b.sphere(r * rng.range(0.16, 0.26), { x: p[0] + Math.cos(a) * r * 0.75, y: y - 0.05, z: p[2] + Math.sin(a) * r * 0.75, segments: 7 });
  }
}
