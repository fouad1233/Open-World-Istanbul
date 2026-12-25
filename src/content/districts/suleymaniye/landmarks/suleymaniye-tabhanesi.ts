import type { LandmarkBuilder } from '@contracts';
import { drum, leadDome, moulding, Parts, rectOutline } from '@kit/ottoman/index.ts';
import { terracedCloister } from './parts/cloister.ts';

/** Guest house of the complex: a court between vaulted halls with larger domes at the four corners. Origin: middle of the plan, floor on street level; −Z looks to the street (south-east). */
export default {
  build(b) {
    const parts = new Parts();
    terracedCloister(b, parts, { width: 52, depth: 44, drop: 8.6, chimneys: false });
    for (const x of [1, -1]) for (const z of [1, -1]) b.at(x * 21, 0, z * 17, () => {
      b.mat('limestone').box(10.6, 7.4, 10.6, { skip: 'b' }).collideBox(10.6, 7.4, 10.6);
      if (b.lod < 2) moulding(b, rectOutline(10.6, 10.6), 6.9, 0.8);
      b.mat('lead').box(10.4, 0.2, 10.4, { y: 7.35, skip: 'b' });
      b.at(0, 7.4, 0, () => drum(b, { r: 4.6, h: 1, windows: 8, buttresses: false }));
      b.at(0, 8.4, 0, () => leadDome(b, { r: 4.7, rise: 3.7, segments: 28 }));
      if (b.lod < 2) for (const [k, face] of [[0, z < 0], [1, x < 0], [2, z > 0], [3, x > 0]] as const) if (face) b.at({ ry: (k * Math.PI) / 2 }, () => {
        for (const wx of [-2.6, 2.6]) for (const y of [1.2, 4.3]) b.mat('marble').box(1.5, 1.9, 0.1, { x: wx, y, z: -5.32 }).mat('window', '#4d5a60').box(1.2, 1.6, 0.1, { x: wx, y: y + 0.15, z: -5.36 });
      });
    });
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
