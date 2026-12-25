import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';

/**
 * Kamondo Stairs (about 1870): two curved flights that part, meet at a landing, part again and meet at the top.
 * Origin in the middle of the stair, −Z looks down to Bankalar Caddesi, the stair climbs towards +Z.
 */
const RISE = 5.2;
const WIDTH = 1.5;
const STONE = '#c9bfae';

/** Flights as plan points [x, z] with the heights at both ends. */
const FLIGHTS: ReadonlyArray<{ path: readonly Vec2[]; from: number; to: number }> = [-1, 1].flatMap((s) => [
  { path: [[s * 0.8, -6], [s * 2.8, -5], [s * 3.5, -3]] as Vec2[], from: 0, to: 1.4 },
  { path: [[s * 3.5, -3], [s * 2.8, -1], [s * 0.9, 0]] as Vec2[], from: 1.4, to: 2.6 },
  { path: [[s * 0.9, 0.8], [s * 2.8, 1.8], [s * 3.5, 3.6]] as Vec2[], from: 2.6, to: 3.9 },
  { path: [[s * 3.5, 3.6], [s * 2.8, 5.4], [s * 0.9, 6.2]] as Vec2[], from: 3.9, to: RISE },
]);

function flight(b: ModelBuilderApi, path: readonly Vec2[], from: number, to: number): void {
  const legs = path.slice(1).map((end, i) => ({ a: path[i]!, end, length: Math.hypot(end[0] - path[i]![0], end[1] - path[i]![1]) }));
  const total = legs.reduce((sum, leg) => sum + leg.length, 0);
  let walked = 0;
  for (const { a, end, length } of legs) {
    const ry = Math.atan2(end[0] - a[0], end[1] - a[1]);
    const steps = b.lod === 2 ? 1 : Math.max(2, Math.round(length / 0.36));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const top = from + (to - from) * ((walked + t * length) / total);
      const x = a[0] + (end[0] - a[0]) * t, z = a[1] + (end[1] - a[1]) * t;
      b.mat('limestone', STONE).box(WIDTH, top + 0.02, length / steps + 0.08, { x, z, ry });
      if (b.lod === 2) continue;
      // Parapet on the outer side of the flight, with a rounded coping.
      for (const side of [-1, 1]) {
        const px = x + Math.cos(ry) * side * WIDTH / 2, pz = z - Math.sin(ry) * side * WIDTH / 2;
        if (Math.abs(px) < Math.abs(x)) continue;
        b.mat('limestone', '#bdb29f').box(0.26, 0.78, length / steps + 0.1, { x: px, y: top, z: pz, ry });
        b.mat('marble', '#d8d0c0').box(0.38, 0.14, length / steps + 0.1, { x: px, y: top + 0.78, z: pz, ry, bevel: 0.05 });
      }
    }
    walked += length;
  }
}

/** Square newel post with a ball on top. */
function post(b: ModelBuilderApi, x: number, y: number, z: number): void {
  b.mat('limestone', '#bdb29f').box(0.55, y + 1.05, 0.55, { x, z, bevel: 0.05 });
  b.mat('marble', '#d8d0c0').box(0.7, 0.16, 0.7, { x, y: y + 1.05, z, bevel: 0.04 }).sphere(0.22, { x, y: y + 1.19, z });
}

export default {
  build(b) {
    b.solid(() => {
      for (const f of FLIGHTS) flight(b, f.path, f.from, f.to);
      b.mat('limestone', STONE).box(2.6, 2.6, 1.6, { z: 0.4 });
      b.box(3.4, RISE, 1.4, { z: 6.7 });
    });
    for (const s of [-1, 1]) {
      post(b, s * 1.65, 0, -6.4);
      post(b, s * 4.3, 1.4, -3);
      post(b, s * 4.3, 3.9, 3.6);
      post(b, s * 1.8, RISE, 7.1);
    }
    if (b.lod === 2) return;
    // Low front wall of the middle landing with its moulding.
    b.mat('marble', '#d8d0c0').box(2.8, 0.18, 0.4, { y: 2.6, z: -0.4, bevel: 0.05 });
    b.mat('limestone', '#a99e8b').box(1.5, 1.5, 0.1, { y: 0.5, z: -0.45 });
    b.anchor('sit.1', [2.8, 1.0, -5], 0).anchor('sit.2', [-2.8, 1.0, -5], 0).anchor('photo.1', [0, 0, -13], Math.PI);
  },
} satisfies LandmarkBuilder;
