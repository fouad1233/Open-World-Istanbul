import type { LandmarkBuilder, Vec3 } from '@contracts';
import { ball, crown } from '@kit/plants/index.ts';
import { roadSign } from '@kit/props/street/signs.ts';
import { paintedKerb } from './parts/along.ts';
import { candle, clipped, CYPRESS, egg, hedgeRow, JUNIPER } from './parts/topiary.ts';
import { stem } from './parts/yard.ts';

/**
 * Island in the forecourt of the main gate: lawn, two spirals and an egg of cypress, an olive, two red-leaved bushes, a low hedge and a painted kerb round it.
 * Origin: middle of the circle; -Z looks north. Circle: OpenStreetMap; the places of the plants after the film.
 */
const R = 6.7;

export default {
  build(b) {
    const ring = (r: number, n: number): Vec3[] => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, 0, Math.sin((i / n) * Math.PI * 2) * r]);
    b.solid(() => b.mat('grass', '#86a548').cylinder(R - 0.1, 0.13, { segments: 40, caps: true }));
    if (b.lod < 2) paintedKerb(b, ring(R, b.lod ? 16 : 42));
    b.at(0, 0.12, 0, () => {
      b.at(-4.1, 0, -3.1, () => clipped(b, { h: 2.95, r: 1.02, outline: candle, turns: 5, seed: 3 }));
      b.at(-3.4, 0, 3.1, () => clipped(b, { h: 2.75, r: 0.98, outline: candle, turns: 4.4, seed: 8 }));
      b.at(2.8, 0, 4.6, () => clipped(b, { h: 3.2, r: 1.1, outline: egg, leaf: CYPRESS, seed: 5 }));
      b.at(2.2, 0, 1.5, () => {
        b.mat('bark', '#7a7064');
        stem(b, [[0, -0.3, 0], [0.03, 0.12, 0], [-0.05, 0.7, 0.04], [0.04, 1.35, 0]], 0.17, 0.12, 9, 0.4);
        for (const [x, z] of [[1, 0.3], [-0.8, 0.8], [-0.4, -1], [0.7, -0.7]] as const) stem(b, [[0.03, 1.2, 0], [x * 0.5, 2.1, z * 0.5], [x, 3.2, z]], 0.075, 0.03, 5);
        crown(b, { seed: 67, bottom: 1.35, top: 4.75, radius: 1.95, clouds: 12, cloud: 0.4, profile: ball, sprays: 1060, spray: 0.44, droop: -0.1, leaves: { mat: 'leaves', tints: ['#98a68a', '#8a9a7a', '#adb79e', '#7b8b69'] } });
      });
      b.collideCylinder(0.25, 2, { x: 2.2, z: 1.5 });
      for (const [x, z, h, s] of [[-1.6, 4, 2.7, 21], [-0.9, 3.2, 1.7, 22]] as const) b.at(x, 0, z, () => {
        crown(b, { seed: s, bottom: h * 0.52, top: h, radius: h * 0.4, clouds: 7, cloud: 0.45, profile: ball, sprays: 420, spray: 0.24, leaves: { mat: 'leaves', tints: ['#8a4a36', '#7c5a34', '#9c5a40', '#6f6a35'] } });
        b.mat('bark', '#6b5a48');
        for (const a of [0.4, 2.3, 4.6]) stem(b, [[Math.cos(a) * 0.08, -0.2, Math.sin(a) * 0.08], [Math.cos(a) * 0.12, h * 0.3, Math.sin(a) * 0.12], [Math.cos(a) * h * 0.2, h * 0.72, Math.sin(a) * h * 0.2]], 0.04, 0.02, 5);
      });
      b.at(0, 0, 0.4, () => clipped(b, { h: 0.48, r: 1.15, outline: (t) => (t < 0.8 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2))), leaf: { ...CYPRESS, tints: ['#4c5f2c', '#5a6c34', '#6b5a34'], body: '#33401f' }, seed: 4 }));
      // Loose hedge of creeping juniper behind the kerb.
      hedgeRow(b, ring(R - 0.68, 28).slice(0, 28), { w: 0.95, h: 0.42, leaf: JUNIPER, twigs: 95, length: 0.34, rough: 0.28, closed: true, seed: 6 });
    });
    // Stop sign of the way out, seen from behind.
    b.at({ x: 5.2, z: 11.6, ry: 2.75 }, () => roadSign(b, 'stop', { size: 0.75, h: 2.1 }));
  },
} satisfies LandmarkBuilder;
