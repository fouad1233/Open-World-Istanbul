/** Level ground round the main gate: painted kerbs of the traffic islands, signs, and what stands south of the way out. Frame of the landmark `gtu-ana-kapi`. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { roadSign, trafficMirror } from '@kit/props/street/signs.ts';
import { paintedKerb } from './along.ts';
import { hedgeRow } from './topiary.ts';

const line = (...p: ReadonlyArray<readonly [number, number]>): Vec3[] => p.map(([x, z]) => [x, 0, z]);
const GALVANISED = ['metal-painted', '#d3d6d6'] as const, SHEET = ['metal-painted', '#dfe3e1'] as const;

/** Every kerb runs with its road face on the line and the stone to the right of the way. */
export function kerbs(b: ModelBuilderApi): void {
  paintedKerb(b, line([-10.4, 5], [-10.1, -1], [-9.8, -7], [-9.5, -12], [-9.2, -15], [-8.4, -17.1], [-7.5, -18.7], [-6.35, -19.7], [-5.1, -20.2], [-3.5, -20.1], [-2.2, -19.7]), { ends: true });
  paintedKerb(b, line([2.6, -19.8], [4.2, -20.3], [5.8, -20.6]), { ends: true });
  paintedKerb(b, line([6.6, -4.5], [8.2, -4.9]), { ends: true });
  paintedKerb(b, line([11, 13.5], [11.2, 8], [11.5, 3], [12.5, 0.9], [13.6, -0.7], [14.5, -2.3], [15.6, -4.6], [17, -8], [17.8, -14], [18.4, -20]), { ends: true });
}

/** Arched roof of pale sheets on two rows of posts, `l` metres along z, with a mast and ties at every pair. */
function arcade(b: ModelBuilderApi, l: number, w: number, step: number): void {
  const n = Math.max(1, Math.round(l / step)), low = 2.35, rise = 0.5, m = b.detail ? 8 : 4, arc = Array.from({ length: m + 1 }, (_, i): readonly [number, number] => [-w / 2 + (w * i) / m, low + rise * Math.sin((i / m) * Math.PI)]);
  b.mat(...SHEET);
  for (let i = 1; i <= m; i++) {
    const [p, q] = [arc[i - 1]!, arc[i]!];
    b.quad([p[0], p[1], l / 2], [q[0], q[1], l / 2], [q[0], q[1], -l / 2], [p[0], p[1], -l / 2]).quad([q[0], q[1] - 0.03, l / 2], [p[0], p[1] - 0.03, l / 2], [p[0], p[1] - 0.03, -l / 2], [q[0], q[1] - 0.03, -l / 2]);
  }
  b.mat(...GALVANISED);
  for (let i = 0; i <= n; i++) {
    const z = -l / 2 + (l * i) / n;
    b.box(0.09, low + 1.25, 0.09, { x: w / 2 - 0.1, z, skip: 'b' }).box(0.07, low + 0.05, 0.07, { x: -w / 2 + 0.1, z, skip: 'b' });
    if (b.detail) b.tube([[w / 2 - 0.1, low + 1.2, z], [-w / 2 + 0.3, low + 0.17, z]], 0.02, { segments: 5 });
    b.collideBox(0.12, 2.3, 0.12, { x: w / 2 - 0.1, z });
  }
}

export function southSide(b: ModelBuilderApi): void {
  // Covered walk along the way out, with the cash machine of the district under its end.
  b.at(23.4, 0, -10.2, () => arcade(b, 23, 2.6, 2.9));
  // Stand for bicycles beside the tower: yellow hoops under a roof of the same kind.
  b.at({ x: 15.6, z: 6.9, ry: Math.PI / 2 }, () => {
    arcade(b, 5.4, 2.4, 2.7);
    b.mat('metal-painted', '#e6d877');
    for (let i = 0; i < 8; i++) b.tube([[-0.3, 0, -2.2 + i * 0.62], [-0.3, 0.75, -2.2 + i * 0.62], [0.35, 0.75, -2.2 + i * 0.62], [0.35, 0, -2.2 + i * 0.62]], 0.024, { segments: b.detail ? 6 : 3, elbow: b.detail ? 0.28 : 0 });
    b.collideBox(0.7, 0.75, 4.6);
  });
  hedgeRow(b, line([16.2, -0.4], [17, 2.6]), { w: 1.4, h: 1.9, leaf: { mat: 'leaves', tints: ['#3f5a2c', '#4b6834', '#364f27'], body: '#26361b' }, twigs: 200, length: 0.24, rough: 0.1, seed: 11 });
  // Parcel lockers, white with a red band.
  b.at({ x: 19.4, z: 0.9, ry: 0.12 }, () => {
    b.collideBox(3, 2.05, 0.8);
    b.mat('metal-painted', '#dcdad6').box(3, 2, 0.8).mat('metal-painted', '#c9382f').box(3.01, 0.62, 0.81, { y: 1.05 }).mat('metal-painted', '#9fa3a6').box(3.2, 0.07, 1.05, { y: 2, z: -0.08 });
    if (!b.detail) return;
    b.mat('metal-painted', '#a8a6a2');
    for (let i = 1; i < 6; i++) b.box(0.012, 1.95, 0.006, { x: -1.5 + i * 0.5, y: 0.03, z: -0.407 });
    b.sign('KARGO DOLABI', 1.5, 0.3, { x: 0.45, y: 1.2, z: -0.412, background: '#c9382f', color: '#ffffff', glow: 0.1 });
  });
  b.at({ x: 18.6, z: -2, ry: 0.5 }, () => trafficMirror(b, { h: 2.7 }));
}

/** Signs of the two lanes in. */
export function signs(b: ModelBuilderApi): void {
  b.at({ x: -8.05, z: -15.4, ry: -0.15 }, () => {
    b.mat('metal-painted', '#a7abad').cylinder(0.03, 1.5, { segments: 8 }).collideCylinder(0.05, 1.5);
    b.mat('metal-painted', '#c8452e').box(0.6, 0.5, 0.02, { y: 1.35, z: -0.03 });
    if (b.detail) b.sign('MİSAFİR\nGİRİŞİ', 0.54, 0.42, { y: 1.39, z: -0.042, background: '#c8452e', color: '#ffffff', glow: 0 });
  });
  b.at({ x: -8.8, z: 5.6, ry: 0.1 }, () => roadSign(b, 'speed-30', { h: 2.3 }));
}
