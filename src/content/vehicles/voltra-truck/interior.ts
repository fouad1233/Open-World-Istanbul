/** Bare cabin: white shelf for a dashboard, one big screen, a steering wheel cut off at top and bottom. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { carSeat } from '@kit/vehicle/index.ts';
import { fold, ridge, roofX, SILL, top } from './sheet.ts';

/** Hip points: `[x, y, z]` of the right-hand seats. */
export const HIPS = { front: [0.42, 0.84, -0.24], rear: [0.44, 0.78, 0.6] } as const satisfies Record<string, Vec3>;

export function interior(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const floor = SILL + 0.02;
  b.mat('carpet', '#2b2c2f').ao(0.5).box(1.72, 0.02, 2.4, { y: floor, z: -0.2 });
  b.box(1.72, 0.55, 0.03, { y: floor, z: -1.4 }).box(1.6, 0.86, 0.03, { y: floor, z: 0.93 });
  b.mat('fabric', '#dcdad4').ao(0.8);
  b.mirrorX((c) => {
    for (const [z0, z1] of [[-0.42, 0.9]] as const) c.quad([0, ridge(z0) - 0.03, z0], [roofX(z0) * 0.1, ridge(z0) - 0.03, z0], [roofX(z1) * 0.1, ridge(z1) - 0.03, z1], [0, ridge(z1) - 0.03, z1]);
    for (const [hip, kind] of [[HIPS.front, 'bucket'], [HIPS.rear, 'chair']] as const) {
      c.mat('leather', '#c9c7c0').ao(0.85).at(hip[0], hip[1], hip[2], (d) => carSeat(d, kind, hip[1] - floor));
    }
  });
  // Dashboard: a shelf as deep as a desk under the endless windscreen.
  const y = fold(-1.2) - 0.02;
  b.mat('plastic', '#dedcd6').ao(0.9).box(1.72, 0.05, 0.62, { y, z: -1.13, bevel: 0.015 });
  b.mat('leather', '#2a2b2e').box(1.7, 0.2, 0.42, { y: y - 0.2, z: -1.18, bevel: 0.03 });
  b.mat('led-white', '#cfe4ff').box(1.66, 0.006, 0.004, { y: y - 0.012, z: -0.965 });
  b.at({ y: y + 0.05, z: -0.86, rx: -0.12 }, (c) => {
    c.mat('black').ao(1).box(0.42, 0.25, 0.018, { bevel: 0.005 });
    c.mat('window', '#26496b').box(0.4, 0.23, 0.002, { y: 0.01, z: 0.0105, skip: 'ftblr' });
    c.mat('led-white', '#9fc6e8').box(0.14, 0.008, 0.001, { x: 0.09, y: 0.19, z: 0.012 }).box(0.08, 0.06, 0.001, { x: -0.12, y: 0.06, z: 0.012 });
  });
  b.mat('plastic', '#3a3b3e').ao(0.8).box(0.24, 0.34, 0.86, { y: floor, z: -0.3, bevel: 0.02 });
  b.at({ x: -HIPS.front[0], y: 1.13, z: -0.72, rx: -0.42 }, (c) => {
    c.mat('black').at({ rx: -Math.PI / 2 }, (d) => d.cylinder(0.035, 0.26, { segments: 10 }));
    c.node('steering', [0, 0, 0], (d) => {
      d.mat('leather', '#1d1d1f').ao(1);
      const rim = Array.from({ length: 24 }, (_, i): Vec3 => {
        const a = (Math.PI * 2 * i) / 24, e = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.55;
        return [e(Math.cos(a)) * 0.18, e(Math.sin(a)) * 0.125, 0];
      });
      d.tube(rim, 0.016, { segments: 7, closed: true });
      d.box(0.33, 0.055, 0.022, { y: -0.03, bevel: 0.008 }).box(0.12, 0.09, 0.03, { y: -0.045, bevel: 0.01 });
    });
  });
  const [, my, mz] = top(-0.62, 0);
  b.mat('black').box(0.25, 0.065, 0.02, { y: my - 0.1, z: mz, bevel: 0.006 }).mat('chrome').box(0.23, 0.05, 0.002, { y: my - 0.092, z: mz + 0.011 });
}
