/** Everything bolted to the body: wheels, suspension, halo, mirrors, lamps, exhaust and plate. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { halo, numberPlate, part, pod, wheel, WHEEL_NODES } from '@kit/vehicle/index.ts';
import { AXLES, FRONT, REAR } from './plan.ts';

export function racingWheels(b: ModelBuilderApi): void {
  AXLES.forEach(({ x, z, size }, axle) => b.mirrorX((c, side) => {
    part(c, WHEEL_NODES[axle * 2 + (side > 0 ? 1 : 0)]!, [x, size.radius, z], (n) => n.at(x, size.radius, z, (m) => {
      wheel(m, size, { rim: 'aero', rimSize: 0.65, color: '#1c1d21', band: '#e8c400' });
      // Open wheels show their inner side: a cover closes it.
      if (b.lod === 0) m.at({ x: -size.width * 0.43, rz: -Math.PI / 2 }, (d) => d.mat('carbon').ao(0.8).cylinder(size.radius * 0.655, 0.03, { segments: 28 }));
    }));
    if (b.detail) c.at({ x: x - size.width * 0.5, y: size.radius, z, rz: -Math.PI / 2 }, (d) => d.mat('carbon').ao(0.7).cylinder(0.17, 0.07, { segments: 14 }));
  }));
}

/** Wishbones shaped like small wings, push rods, track rods and drive shafts. */
export function suspension(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const r = 0.36, o = { segments: b.lod === 0 ? 6 : 3 };
  b.mirrorX((c) => {
    c.mat('carbon').ao(1);
    const arm = (from: Vec3, to: Vec3, t = 0.014): void => void c.tube([from, to], t, o);
    const f = FRONT, hub = f.x - 0.1;
    arm([0.17, 0.5, f.z - 0.28], [hub, r + 0.14, f.z]);
    arm([0.21, 0.52, f.z + 0.3], [hub, r + 0.14, f.z]);
    arm([0.14, 0.25, f.z - 0.3], [hub, r - 0.15, f.z]);
    arm([0.21, 0.23, f.z + 0.34], [hub, r - 0.15, f.z]);
    arm([0.19, 0.53, f.z + 0.06], [hub, r - 0.12, f.z - 0.01], 0.011);
    arm([0.16, 0.36, f.z - 0.16], [hub, r - 0.02, f.z - 0.13], 0.01);
    const q = REAR, end = q.x - 0.14;
    arm([0.14, 0.42, q.z - 0.42], [end, r + 0.13, q.z]);
    arm([0.08, 0.38, q.z + 0.18], [end, r + 0.13, q.z]);
    arm([0.14, 0.2, q.z - 0.4], [end, r - 0.15, q.z]);
    arm([0.07, 0.22, q.z + 0.22], [end, r - 0.15, q.z]);
    arm([0.08, 0.3, q.z], [end, r, q.z], 0.022);
  });
}

export function safety(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.at({ y: 0.785, z: 0.0 }, (c) => halo(c, '#1a1b1e'));
  b.mirrorX((c) => {
    // Mirrors on two thin stalks at the edge of the side pods.
    c.mat('carbon').ao(1).tube([[0.36, 0.6, -0.62], [0.6, 0.69, -0.56]], 0.009, { segments: 4 }).tube([[0.6, 0.6, -0.36], [0.62, 0.68, -0.54]], 0.009, { segments: 4 });
    c.at({ x: 0.64, y: 0.71, z: -0.55 }, (d) => {
      pod(d.mat('paint'), [{ at: -0.06, w: 0.09, h: 0.03, n: 3 }, { at: -0.03, w: 0.19, h: 0.07, n: 4 }, { at: 0.02, w: 0.2, h: 0.075, n: 5 }], { segments: 14 });
      d.mat('chrome').box(0.175, 0.052, 0.003, { y: -0.026, z: 0.021 });
      d.mat('indicator').box(0.05, 0.012, 0.006, { x: 0.05, y: -0.006, z: -0.052 });
    });
  });
}

/** Lamps for the road: slim strips beside the nose, the blinking rain light behind. */
export function lamps(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mirrorX((c) => c.at({ x: 0.112, y: 0.335, z: -2.13, ry: -0.09, rx: -0.2 }, (d) => d.mat('carbon').ao(1).box(0.05, 0.05, 0.16, { bevel: 0.01 }).mat('headlight', '#eaf2ff').box(0.04, 0.032, 0.008, { y: 0.009, z: -0.082 })));
  b.mat('carbon').ao(1).at({ y: 0.25, z: 2.24 }, (c) => c.box(0.12, 0.14, 0.32, { bevel: 0.02 }));
  b.mat('taillight').box(0.075, 0.1, 0.012, { y: 0.27, z: 2.405 });
  b.at({ y: 0.45, z: 2.02, rx: Math.PI / 2 - 0.12 }, (c) => {
    c.mat('steel', '#8a7f78').ao(1).lathe([[0.06, -0.12], [0.062, 0.12], [0.055, 0.125], [0.052, -0.02]], { segments: b.lod === 0 ? 18 : 8, caps: false });
    c.mat('black').cylinder(0.054, 0.01, { segments: 12 });
  });
  if (b.detail) b.at({ y: 0.185, z: 2.43, ry: Math.PI }, (c) => numberPlate(c, '34 GP 026', { scale: 0.62 }));
}
