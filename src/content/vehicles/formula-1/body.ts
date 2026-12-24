/** Survival cell with the open cockpit, side pods, airbox and engine cover, floor and diffuser. */
import type { LoftSection, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { cushion, pod, slab } from '@kit/vehicle/index.ts';
import { SEAT } from './plan.ts';

/** Half section: floor, side, rim and the middle of the top. */
const section = (w: number, low: number, high: number, rim: number, crown = 0.02): Vec2[] => [[0, low], [w * 0.62, low], [w, low + (high - low) * 0.45], [w * 0.96, high - 0.03], [rim, high], [0, high + crown]];

const COCKPIT = { front: -0.72, back: 0.2 } as const;

export function monocoque(b: ModelBuilderApi): void {
  const sections: LoftSection[] = [
    { z: -2.47, outline: section(0.075, 0.2, 0.26, 0.04, 0.01) },
    { z: -2.38, outline: section(0.115, 0.185, 0.315, 0.07) },
    { z: -2.0, outline: section(0.14, 0.2, 0.43, 0.09) },
    { z: -1.5, outline: section(0.185, 0.2, 0.565, 0.12) },
    { z: -1.05, outline: section(0.25, 0.14, 0.635, 0.17, 0.018) },
    { z: COCKPIT.front, outline: section(0.31, 0.09, 0.65, 0.235, 0.012), crease: true },
    { z: -0.3, outline: section(0.37, 0.07, 0.655, 0.27, 0), crease: true },
    { z: COCKPIT.back, outline: section(0.37, 0.07, 0.74, 0.25, 0), crease: true },
    { z: 0.5, outline: section(0.34, 0.07, 0.7, 0.16) },
    { z: 1.1, outline: section(0.25, 0.08, 0.56, 0.1) },
    { z: 1.7, outline: section(0.13, 0.13, 0.42, 0.06) },
    { z: 2.12, outline: section(0.075, 0.2, 0.36, 0.04, 0.01) },
  ];
  b.mat('paint').ao(1).loft(b.lod === 2 ? sections.filter((_, i) => [0, 4, 7, 11].includes(i)) : sections, { mirror: true, between: 3, around: 2, crease: [4], skin: (band, i) => (b.lod < 2 && band === 4 && (i === 5 || i === 6) ? null : band < 1 ? 'carbon' : undefined) });
  if (b.detail) cockpit(b);
}

/** Dark tub, seat shell, head rest, and the wheel full of buttons. */
function cockpit(b: ModelBuilderApi): void {
  const { front, back } = COCKPIT, rim = (z: number): number => (z < -0.3 ? 0.235 + ((z - front) / (-0.3 - front)) * 0.035 : 0.27 - ((z + 0.3) / (back + 0.3)) * 0.02);
  const top = (z: number): number => (z < -0.3 ? 0.65 : 0.655 + ((z + 0.3) / (back + 0.3)) * 0.085);
  const zs = [front, -0.5, -0.3, -0.05, back];
  b.mat('carbon').ao(0.6);
  for (let i = 0; i < zs.length - 1; i++) {
    const [p, q] = [zs[i]!, zs[i + 1]!];
    b.mirrorX((c) => c.quad([rim(p), top(p), p], [rim(p) - 0.03, 0.14, p], [rim(q) - 0.03, 0.14, q], [rim(q), top(q), q]).quad([rim(q), top(q), q], [rim(q) - 0.03, 0.14, q], [rim(p) - 0.03, 0.14, p], [rim(p), top(p), p]));
  }
  b.box(0.52, 0.02, back - front, { y: 0.12, z: (front + back) / 2 });
  b.box(0.54, 0.6, 0.02, { y: 0.12, z: back - 0.005 }).box(0.46, 0.5, 0.02, { y: 0.12, z: front + 0.01 });
  // Padded collar around the helmet.
  b.mat('fabric', '#1d1f23').ao(1);
  b.mirrorX((c) => c.tube([[0.235, 0.655, -0.36], [0.25, 0.68, -0.1], [0.23, 0.72, 0.1], [0.12, 0.74, 0.17]], 0.034, { segments: 7 }));
  b.at({ y: 0.7, z: 0.15 }, (c) => cushion(c, 0.3, 0.09, 0.09, 0.03));
  b.mat('fabric', '#26282d').at({ y: SEAT.y - 0.05, z: SEAT.z }, (c) => {
    cushion(c, 0.4, 0.05, 0.34, 0.02);
    c.at({ y: 0.03, z: 0.13, rx: 0.32 }, (d) => cushion(d, 0.42, 0.46, 0.06, 0.03));
  });
  b.mat('metal-painted', '#c8102e');
  b.mirrorX((c) => c.at({ x: 0.075, y: 0.17, z: 0.128, rx: 0.32 }, (d) => d.box(0.04, 0.4, 0.008, { bevel: 0.002 })));
  b.at({ y: 0.55, z: -0.42, rx: -0.35 }, (c) => {
    c.mat('black').ao(1).at({ rx: -Math.PI / 2 }, (d) => d.cylinder(0.03, 0.2, { segments: 8 }));
    c.node('steering', [0, 0, 0], (d) => {
      d.mat('carbon').ao(1).box(0.2, 0.115, 0.024, { y: -0.055, bevel: 0.01 });
      d.mirrorX((e) => pod(e.mat('leather', '#17181b'), [{ at: -0.075, x: 0.125, y: 0, w: 0.03, h: 0.034 }, { at: 0, x: 0.138, y: 0, w: 0.036, h: 0.042 }, { at: 0.075, x: 0.12, y: 0, w: 0.03, h: 0.032 }], { axis: 'y', segments: 8 }));
      d.mat('black').box(0.085, 0.045, 0.004, { y: -0.005, z: 0.014 });
      [['#e02020', -0.078, 0.035], ['#19a34a', 0.078, 0.035], ['#f2b705', -0.07, -0.03], ['#2f7fe0', 0.07, -0.03], ['#f0f0f0', -0.03, -0.035], ['#e07b00', 0.03, -0.035]].forEach(([tint, x, y]) => d.mat('metal-painted', tint as string).box(0.016, 0.016, 0.008, { x: x as number, y: (y as number) - 0.008, z: 0.014 }));
      for (let i = 0; i < 7; i++) d.mat(i < 3 ? 'led-green' : i < 5 ? 'led-red' : 'led-blue').box(0.008, 0.006, 0.004, { x: (i - 3) * 0.013, y: 0.045, z: 0.013 });
    });
  });
}

/** Side pods with a high mouth, an undercut below and a slope that sinks towards the rear axle. */
export function sidePods(b: ModelBuilderApi): void {
  b.mirrorX((c) => {
    c.mat('paint').ao(1);
    pod(c, [
      { at: -0.44, x: 0.53, y: 0.5, w: 0.46, h: 0.21, n: 5 }, { at: -0.36, x: 0.525, y: 0.495, w: 0.5, h: 0.25, n: 5 }, { at: -0.05, x: 0.51, y: 0.455, w: 0.52, h: 0.31, n: 4.4 }, { at: 0.35, x: 0.48, y: 0.38, w: 0.5, h: 0.36, n: 4 },
      { at: 0.8, x: 0.39, y: 0.31, w: 0.44, h: 0.34, n: 3.4 }, { at: 1.2, x: 0.27, y: 0.25, w: 0.34, h: 0.27, n: 3 }, { at: 1.6, x: 0.15, y: 0.22, w: 0.22, h: 0.18, n: 2.6 }, { at: 1.95, x: 0.08, y: 0.24, w: 0.1, h: 0.12, n: 2.4 },
    ], { segments: b.lod === 0 ? 26 : 12, open: true });
    if (b.lod === 2) return;
    // Mouth of the radiator duct: a lip and a dark funnel.
    pod(c, [{ at: -0.44, x: 0.53, y: 0.5, w: 0.46, h: 0.21, n: 5 }, { at: -0.452, x: 0.53, y: 0.5, w: 0.445, h: 0.195, n: 5 }, { at: -0.44, x: 0.53, y: 0.5, w: 0.425, h: 0.175, n: 5 }], { segments: 26, open: true });
    c.mat('black').ao(0.5);
    pod(c, [{ at: -0.44, x: 0.53, y: 0.5, w: 0.425, h: 0.175, n: 5 }, { at: -0.2, x: 0.52, y: 0.48, w: 0.36, h: 0.13, n: 4 }], { segments: b.lod === 0 ? 26 : 12, bowl: true });
    c.quad([0.3, 0.38, -0.26], [0.75, 0.38, -0.26], [0.75, 0.58, -0.26], [0.3, 0.58, -0.26]).quad([0.3, 0.58, -0.26], [0.75, 0.58, -0.26], [0.75, 0.38, -0.26], [0.3, 0.38, -0.26]);
    if (!b.detail) return;
    // Cooling gills on the slope.
    c.mat('black').ao(0.8);
    for (let i = 0; i < 6; i++) c.at({ x: 0.45 - i * 0.012, y: 0.57 - i * 0.012, z: 0.32 + i * 0.075, rx: 0.13 }, (d) => d.box(0.2, 0.012, 0.03));
  });
}

/** Airbox over the driver's head, engine cover and the flat fin along its spine. */
export function engineCover(b: ModelBuilderApi): void {
  const w = [0.24, 0.27, 0.27, 0.24, 0.18, 0.1, 0.05], y = [0.86, 0.855, 0.82, 0.73, 0.6, 0.48, 0.4], h = [0.2, 0.23, 0.28, 0.34, 0.34, 0.28, 0.14], z = [0.24, 0.31, 0.5, 0.85, 1.25, 1.75, 2.1];
  b.mat('paint').ao(1);
  pod(b, z.map((at, i) => ({ at, y: y[i]!, w: w[i]!, h: h[i]!, n: 2.6 })), { segments: b.lod === 0 ? 24 : 10, open: true });
  slab(b.mat('paint'), FIN, 0.014);
  if (b.lod === 2) return;
  b.mat('black').ao(0.5);
  pod(b, [{ at: 0.24, y: 0.86, w: 0.21, h: 0.17, n: 2.6 }, { at: 0.4, y: 0.84, w: 0.15, h: 0.12, n: 2.4 }], { segments: b.lod === 0 ? 20 : 10, bowl: true });
  b.quad([-0.1, 0.77, 0.36], [0.1, 0.77, 0.36], [0.1, 0.94, 0.36], [-0.1, 0.94, 0.36]).quad([-0.1, 0.94, 0.36], [0.1, 0.94, 0.36], [0.1, 0.77, 0.36], [-0.1, 0.77, 0.36]);
  // Lip of the intake and its two splitters.
  b.mat('paint').ao(1);
  pod(b, [{ at: 0.24, y: 0.86, w: 0.24, h: 0.2, n: 2.6 }, { at: 0.226, y: 0.86, w: 0.226, h: 0.186, n: 2.6 }, { at: 0.24, y: 0.86, w: 0.21, h: 0.17, n: 2.6 }], { segments: b.lod === 0 ? 24 : 10, open: true });
  if (!b.detail) return;
  b.mat('carbon').box(0.012, 0.17, 0.05, { y: 0.775, z: 0.27 }).box(0.2, 0.01, 0.05, { y: 0.855, z: 0.27 });
  // Camera pod on top.
  b.mat('metal-painted', '#f2b705');
  b.at({ y: 0.965, z: 0.33 }, (c) => slab(c, [[-0.03, 0], [-0.02, 0.025], [0.04, 0.025], [0.05, 0]], 0.2, 0.006));
}

/** Side view of the fin, `[z, y]`; the tulips stand on it. */
export const FIN: readonly Vec2[] = [[0.75, 0.85], [0.95, 0.89], [2.05, 0.8], [2.13, 0.62], [2.05, 0.42], [1.4, 0.6]];

/** Flat floor with its fences, the plank and the diffuser. */
export function floor(b: ModelBuilderApi): void {
  const half: Vec2[] = [[0.16, -0.9], [0.34, -0.82], [0.74, -0.46], [0.79, -0.2], [0.79, 0.9], [0.72, 1.2], [0.52, 1.34], [0.5, 2.0]];
  if (b.lod === 2) return void b.mat('carbon').ao(0.8).box(1.5, 0.022, 2.6, { y: 0.045, z: 0.6 });
  b.mat('carbon').ao(0.8).extrude([...half, ...[...half].reverse().map(([x, z]): Vec2 => [-x, z])], 0.022, { y: 0.045, caps: 'both' });
  const ramp: Vec3[] = [[-0.5, 0.05, 1.98], [0.5, 0.05, 1.98], [0.52, 0.23, 2.42], [-0.52, 0.23, 2.42]];
  b.polygon(ramp).polygon([...ramp].reverse());
  b.mat('wood-light', '#8a6a44').box(0.28, 0.012, 2.5, { y: 0.034, z: 0.4 });
  b.mat('carbon');
  for (const x of [-0.5, -0.3, -0.13, 0.13, 0.3, 0.5]) b.at({ x }, (c) => slab(c, [[1.98, 0.045], [2.4, 0.07], [2.45, 0.24], [2.38, 0.25], [1.98, 0.09]], 0.009));
  b.mirrorX((c) => {
    // Upright boards that turn the wake of the front wheels inwards.
    for (const [x, z, h, ry] of [[0.44, -0.86, 0.34, 0.24], [0.56, -0.78, 0.4, 0.2], [0.68, -0.68, 0.36, 0.14]] as const) c.at({ x, y: 0.06, z, ry }, (d) => slab(d.mat('carbon').ao(1), [[-0.12, 0], [0.24, 0], [0.24, h * 0.8], [0.12, h], [-0.02, h], [-0.12, h * 0.6]], 0.009));
    c.at({ x: 0.785 }, (d) => slab(d.mat('carbon'), [[-0.35, 0.06], [0.95, 0.06], [0.95, 0.11], [0.5, 0.085], [-0.2, 0.085], [-0.35, 0.14]], 0.009));
  });
}
