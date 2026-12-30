/** What hangs on the campus houses and stands beside them: outdoor units, thin railings. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Front, Skin } from './front.ts';
import { dense } from './along.ts';

/** Dark blue-black paint of railings, frames and posts. */
export const NAVY: Skin = ['metal-painted', '#27303f'];

/** Outdoor unit of an air conditioner, back at z = 0, foot at y = 0: a small one for a wall, or `tall` with two fans for the ground. */
export function acUnit(b: ModelBuilderApi, at: { x?: number; y?: number; z?: number; ry?: number }, tall = false): void {
  if (b.lod === 2) return;
  const [w, h, d] = tall ? [0.94, 1.34, 0.36] : [0.8, 0.56, 0.3];
  b.at(at, () => {
    b.mat('metal-painted', '#dcdcd6').box(w, h, d, { z: -d / 2 - 0.05, bevel: b.detail ? 0.015 : 0 });
    if (tall) b.collideBox(w, h, d, { z: -d / 2 });
    if (!b.detail) return;
    for (const y of tall ? [0.36, 0.98] : [0.28]) {
      b.mat('metal-painted', '#4c5256').at({ x: tall ? 0.13 : 0.12, y, z: -d - 0.052, rx: -Math.PI / 2 }, () => b.cylinder(tall ? 0.27 : 0.21, 0.012, { segments: 18 }));
      b.mat('metal-painted', '#b9bbb7').at({ x: tall ? 0.13 : 0.12, y, z: -d - 0.066, rx: -Math.PI / 2 }, () => b.cylinder(0.06, 0.012, { segments: 10 }));
    }
    if (!tall) b.mat('metal-painted', '#8d918f').box(0.04, 0.05, d + 0.05, { x: -0.3, y: -0.05, z: -d / 2 }).box(0.04, 0.05, d + 0.05, { x: 0.3, y: -0.05, z: -d / 2 });
  });
}

/** Railing of thin round bars on posts along a line on the floor. `bars` counts those under the hand rail. */
export function thinRail(b: ModelBuilderApi, line: readonly Vec3[], o: { h?: number; bars?: number; step?: number; skin?: Skin } = {}): void {
  const { h = 0.95, bars = 3, step = 1.05, skin = NAVY } = o, up = (y: number): Vec3[] => line.map((p) => [p[0], p[1] + y, p[2]]);
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1]!, line[i]!];
    b.at({ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, z: (p[2] + q[2]) / 2, ry: Math.atan2(-(q[2] - p[2]), q[0] - p[0]) }, () => b.collideBox(Math.hypot(q[0] - p[0], q[2] - p[2]), h, 0.06));
  }
  if (b.lod === 2) return;
  b.mat(...skin).tube(up(h), 0.024, { segments: b.detail ? 8 : 4 });
  if (!b.detail) return;
  for (let i = 0; i < bars; i++) b.tube(up((h / (bars + 0.6)) * (i + 0.6)), 0.013, { segments: 6 });
  for (const p of dense(line, step)) b.box(0.045, h, 0.045, { x: p[0], y: p[1], z: p[2], skip: 'b' });
}

/** Plastic refuse bin on two wheels with a white recycling label, 1.05 m high; front to -Z. */
export function wheelieBin(b: ModelBuilderApi, at: { x: number; z: number; ry?: number }, color = '#2b6b4e'): void {
  if (b.lod === 2) return;
  b.at(at, () => {
    b.mat('plastic', color).box(0.52, 0.86, 0.52, { y: 0.1, taper: 1.12 }).box(0.62, 0.07, 0.68, { y: 0.96, z: -0.02, bevel: b.detail ? 0.02 : 0 });
    b.collideBox(0.58, 1, 0.6);
    if (!b.detail) return;
    b.box(0.5, 0.05, 0.05, { y: 0.93, z: 0.34 }).mat('paper', '#e9e9e4').box(0.3, 0.42, 0.012, { y: 0.42, z: -0.292 });
    b.mat('paper', '#2f7a4d').box(0.14, 0.14, 0.012, { y: 0.52, z: -0.3 });
    for (const x of [-0.24, 0.24]) b.mat('rubber').at({ x, y: 0.1, z: 0.26, rz: Math.PI / 2 }, () => b.cylinder(0.1, 0.05, { segments: 12 }));
  });
}

/** Frame and bars of a window as flat strips, for LOD 1 only: from thirty metres white frames are what one sees of a wall. */
export function farBars(f: Front, u0: number, y0: number, u1: number, y1: number, nx: number, ny: number, skin: Skin): void {
  if (f.b.lod !== 1) return;
  f.skin(skin);
  for (let i = 0; i <= nx; i++) f.rect(u0 + ((u1 - u0) * i) / nx - 0.05, y0, u0 + ((u1 - u0) * i) / nx + 0.05, y1, 0.05);
  for (let i = 0; i <= ny; i++) f.rect(u0, y0 + ((y1 - y0) * i) / ny - 0.05, u1, y0 + ((y1 - y0) * i) / ny + 0.05, 0.055);
}
