import type { LandmarkBuilder, Vec2, Vec3 } from '@contracts';
import { quayWall } from '@kit/waterfront/index.ts';

/**
 * Stone quay of Eminönü on both sides of the Galata Bridge: a vertical wall with a coping, where the map only has a slope.
 * Origin: pavement behind the fish boats, y = 0 is the walking level, 1.1 m above the sea; +X east, +Z south, not turned.
 * The lines follow the pavement of the map two metres further out. They run from east to west: the sea lies to the right of the way, as the kit wants it.
 */
const EDGES: ReadonlyArray<readonly Vec2[]> = [
  [[40.9, 4.8], [35.9, 1.5], [13.5, 2.6], [-45.7, -35.6], [-45.7, -43.5], [-80.5, -62.9], [-89.1, -64], [-110.4, -105.3]],
  [[200.5, 23.6], [171.6, 7.9], [170.1, -0.6], [148.3, 3.2], [148.3, 11.8], [88.6, 22.3], [77.7, 23.6]],
];
const WIDTH = 4.4;
/** Paving where the hut of the map stood. */
const HUT: readonly Vec2[] = [[-5.6, 3.2], [2.4, 8], [6.6, 1.4], [-1.4, -3.2]];

/** The line moved `d` metres to the land side (left of the way). */
function inland(line: readonly Vec2[], d: number): Vec2[] {
  const normal = (i: number): Vec2 => { const [a, b] = [line[i]!, line[i + 1]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
  return line.map(([x, z], i) => {
    const p = normal(Math.max(0, i - 1)), q = normal(Math.min(line.length - 2, i)), k = d / (1 + p[0] * q[0] + p[1] * q[1]);
    return [x + (p[0] + q[0]) * k, z + (p[1] + q[1]) * k];
  });
}

export default {
  build(b) {
    b.solid(() => b.mat('paving-slab', '#bdb7ab').extrude(HUT, 0.6, { y: -0.61 }));
    for (const edge of EDGES) {
      const inner = inland(edge, WIDTH);
      for (let i = 0; i < edge.length - 1; i++) {
        const strip: Vec2[] = [inner[i]!, inner[i + 1]!, edge[i + 1]!, edge[i]!];
        b.solid(() => b.mat('paving-slab', '#bdb7ab').extrude(strip, 3.2, { y: -3.2 }));
      }
      if (b.lod === 2) edge.forEach(([x, z]) => b.mat('iron-black').box(0.4, 0.7, 0.4, { x, z, skip: 'b' }));   // bollards at the bends
      else quayWall(b, edge.map(([x, z]): Vec3 => [x, 0, z]), { style: 'stone', sea: 1.1, bollards: 14, ladders: 45, tyres: 9, rings: 12 });
    }
    for (const [i, [x, z]] of ([[31, 3.8], [27, 4], [18, 4.4]] as const).entries()) b.anchor(`fishing.${i + 1}`, [x, 0, z], 0);
  },
} satisfies LandmarkBuilder;
