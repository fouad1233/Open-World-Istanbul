/** What hangs on the campus houses and stands beside them: outdoor units, thin railings. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Skin } from './front.ts';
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
