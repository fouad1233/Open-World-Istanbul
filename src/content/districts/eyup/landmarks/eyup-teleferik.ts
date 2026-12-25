import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { cableCabin, CABLE_CABIN, Names } from '@kit/rail/index.ts';

/**
 * Eyüp–Piyer Loti cable car: the shore station at the origin, the hill station at TOP (east, height, south; heading 0),
 * two ropes with a cabin on each and a mast half way. Heights are the ground of the map at both ends and in the middle.
 */
const TOP = [-134, 52, -472] as const;

function station(b: ModelBuilderApi, x: number, y: number, z: number): void {
  b.at(x, y, z, () => {
    b.mat('concrete').box(9, 1, 11).collideBox(9, 1, 11);
    for (const sx of [-4, 4]) for (const sz of [-5, 5]) b.mat('paint', '#d9d5c8').box(0.4, 7, 0.4, { x: sx, y: 1, z: sz });
    b.mat('paint', '#9b2d2a').box(10, 0.8, 12, { y: 7.4 });
    b.mat('glass').box(8, 2.6, 0.1, { y: 1, z: 5 });
    b.mat('iron-black').cylinder(1.6, 0.4, { y: 6.4 });
  });
}

/** A straight steel member between two points, built from short level pieces so that it needs no rotation maths. */
function rope(b: ModelBuilderApi, x: number, from: readonly [number, number, number], to: readonly [number, number, number]): void {
  const n = b.lod === 2 ? 20 : 160;
  const d = [(to[0] - from[0]) / n, (to[1] - from[1]) / n, (to[2] - from[2]) / n] as const;
  for (let i = 0; i < n; i++) b.mat('iron-black').box(0.1, Math.abs(d[1]) + 0.08, Math.abs(d[2]) + 0.05, { x: x + from[0] + d[0] * (i + 0.5), y: from[1] + d[1] * i, z: from[2] + d[2] * (i + 0.5) });
}

export default {
  build(b) {
    station(b, 0, 0, 0);
    station(b, TOP[0], TOP[1], TOP[2]);
    const top = [TOP[0], TOP[1] + 6.8, TOP[2]] as const, mid = [TOP[0] / 2, 31, TOP[2] / 2] as const;
    b.mat('paint', '#d9d5c8').box(1.2, mid[1], 1.2, { x: mid[0], z: mid[2] }).box(7, 0.5, 0.8, { x: mid[0], y: mid[1] - 0.3, z: mid[2] });
    b.collideBox(1.2, mid[1], 1.2, { x: mid[0], z: mid[2] });
    for (const [side, t] of [[-2.6, 0.27], [2.6, 0.68]] as const) {
      rope(b, side, [0, 6.6, 0], mid);
      rope(b, side, mid, top);
      const [a, c, k] = t < 0.5 ? [[0, 6.6, 0] as const, mid, t * 2] : [mid, top, t * 2 - 1];
      if (b.lod < 2) b.at(side + a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k - CABLE_CABIN.rope, a[2] + (c[2] - a[2]) * k, () => cableCabin(b, { seats: 8, accent: '#9b2d2a', number: side < 0 ? '1' : '2', names: new Names(side < 0 ? 'cabin.1/' : 'cabin.2/') }));
    }
  },
} satisfies LandmarkBuilder;
