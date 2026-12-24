import type { LandmarkBuilder, Vec2, Vec3 } from '@contracts';
import { quayWall } from '@kit/waterfront/index.ts';

/**
 * The stone quay from the pier round the mosque to the garden of Esma Sultan: a vertical wall with a coping, where the map only has a slope.
 * Origin: near the bend of the shore in front of the mosque, y = 0 is the walking level, 1.25 m above the sea; +X east, +Z south, not turned.
 * The line follows the pavement of the map, one metre further out.
 */
const EDGE: readonly Vec2[] = [[-62.6, -3.6], [-51, -5.1], [-15.8, -9.4], [28.6, 37.6], [36, 43.3], [43.6, 43.3], [55.4, 33.8], [96, 32.8], [127.4, -5.6]];
const WIDTH = 3.6;

/** The line moved `d` metres to the land side (left of the way). */
function inland(d: number): Vec2[] {
  const normal = (i: number): Vec2 => { const [a, b] = [EDGE[i]!, EDGE[i + 1]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
  return EDGE.map(([x, z], i) => {
    const p = normal(Math.max(0, i - 1)), q = normal(Math.min(EDGE.length - 2, i)), k = d / (1 + p[0] * q[0] + p[1] * q[1]);
    return [x + (p[0] + q[0]) * k, z + (p[1] + q[1]) * k];
  });
}

export default {
  build(b) {
    const inner = inland(WIDTH);
    for (let i = 0; i < EDGE.length - 1; i++) {
      const strip: Vec2[] = [EDGE[i]!, EDGE[i + 1]!, inner[i + 1]!, inner[i]!];
      b.solid(() => b.mat('paving-slab', '#c2bbad').extrude(strip.slice().reverse(), 3.2, { y: -3.2 }));
    }
    if (b.lod === 2) return void EDGE.forEach(([x, z]) => b.mat('iron-black').box(0.4, 0.7, 0.4, { x, z, skip: 'b' }));   // bollards at the bends
    // The sea lies to the right of the way, as the kit wants it.
    const line = EDGE.map(([x, z]): Vec3 => [x, 0, z]);
    quayWall(b, line, { style: 'stone', sea: 1.25, bollards: 14, ladders: 40, tyres: 9, rings: 10 });
    for (const [i, [x, z, yaw]] of ([[-34, -6.4, 0.1], [-6, 0.4, 0.8], [10, 17.2, 0.8], [76, 32, 0]] as const).entries()) b.anchor(`fishing.${i + 1}`, [x, 0, z], Math.PI + yaw);
  },
} satisfies LandmarkBuilder;
