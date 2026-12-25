import type { LandmarkBuilder } from '@contracts';
import { graveyard, Parts, tomb } from '@kit/ottoman/index.ts';

/**
 * Tombs of the sultans on the south flank of Hagia Sophia. Origin: under the dome of Selim II, the one by Sinan (1577);
 * +X looks to the church, where all the porches are. Positions, sizes and heights (16–17 m) from the map.
 */
const TOMBS = [
  { x: 0, z: 0, r: 8.2, sides: 8, h: 8.6, turn: -0.09 },
  { x: -13.6, z: -17.9, r: 8, sides: 6, h: 9, turn: -0.09 },
  { x: -6.6, z: 21, r: 8.1, sides: 8, h: 9, turn: -0.06 },
  { x: -2.7, z: -28.2, r: 4, sides: 8, h: 6.6, turn: 0.2 },
] as const;

export default {
  build(b) {
    const parts = new Parts();
    TOMBS.forEach((t, i) => parts.at(b, { x: t.x, z: t.z, ry: -Math.PI / 2 + t.turn }, () => {
      b.mat('marble-grey').box(t.r * 2.3, 1.7, t.r * 2.3, { y: -1.5, skip: 'b' });
      parts.at(b, { x: 0, y: 0.2, z: 0 }, () => tomb(b, { r: t.r, h: t.h, sides: t.sides, portico: i < 3 }, parts));
    }));
    parts.flush(b);
    // Small graves of princes and mothers between the tombs.
    if (b.lod < 2) for (const [x, z, w, d] of [[-14.5, 6, 7, 5], [1.5, -13.4, 6, 5]] as const) b.at(x, 0, z, () => graveyard(b, { width: w, depth: d }));
  },
} satisfies LandmarkBuilder;
