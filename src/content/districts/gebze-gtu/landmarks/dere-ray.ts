import type { LandmarkBuilder } from '@contracts';
import { meshFence } from './parts/fittings.ts';
import { castWall } from './parts/laid.ts';
import { running, sections, stream } from './parts/stream.ts';
import { RAIL_AT } from './parts/stream-line.ts';
import DATA from './parts/stream.json' with { type: 'json' };

/**
 * Stream of the campus from the pine grove under the railway and into the culvert of the southern road. The deck with the tracks belongs to the map; here are the walls that
 * carry it, plain edge beams and the fence of the railway. Origin: middle of the piece at sea level, -Z looks north; the bed is baked in `parts/stream.json`.
 */
export default {
  build(b) {
    stream(b, 'gtu-dere-ray', { left: 14, right: 2.4, reeds: 2.6, tufts: 2.4, boulders: 1.1, stones: 1.8 });
    const near = sections('gtu-dere-ray').reduce((p, q) => (Math.abs(q.s - RAIL_AT) < Math.abs(p.s - RAIL_AT) ? q : p)), mid = near.at[5]!, [rx, rz] = near.right, [cx, cy, cz] = DATA.rail[0]! as [number, number, number];
    for (const side of [-1, 1]) b.at({ x: mid[0] + rx * 5.5 * side, y: near.level - 0.5, z: mid[2] + rz * 5.5 * side, ry: Math.atan2(rx * side, rz * side) }, () => { castWall(b, 17, 7.25 - near.level + 0.5, { tint: '#9a958a', wet: 0.7 }); b.collideBox(17, 7.25 - near.level + 0.5, 0.6, { z: 0.3 }); });
    // The deck runs with the rails, 14.7 degrees off east.
    b.at({ x: cx, y: 0, z: cz, ry: -0.2566 }, () => {
      for (const [z, turn] of [[-6.95, 0], [6.95, Math.PI]] as const) b.at({ z, ry: turn }, () => {
        b.at({ y: cy - 1.55 }, () => castWall(b, 38, 1.85, { tint: '#8f897e', wet: 0.8 }));
        b.mat('concrete', '#8f897e').box(38, 0.05, 0.35, { y: cy + 0.27, z: 0.17 });
        b.at({ y: cy + 0.3, z: 0.18 }, () => meshFence(b, 37.6));
        b.collideBox(38, 2.6, 0.35, { y: cy - 0.9, z: 0.18 });
      });
    });
  },
  live: (ctx, site) => running('gtu-dere-ray', ctx, site),
} satisfies LandmarkBuilder;
