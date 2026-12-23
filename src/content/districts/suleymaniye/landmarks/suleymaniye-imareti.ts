import type { LandmarkBuilder } from '@contracts';
import { chimney, drum, leadDome, moulding, Parts, rectOutline } from '@kit/ottoman/index.ts';
import { terracedCloister } from './parts/cloister.ts';

/** Soup kitchen of the complex: cloister above high vaults, great kitchen domes with tall chimneys at the back. Origin: middle of the plan, floor on street level; −Z looks to the street (south-east). */
export default {
  build(b) {
    const parts = new Parts();
    terracedCloister(b, parts, { width: 67, depth: 49, drop: 9.2, hall: false });
    // Kitchen and store: four large domed rooms over the north-western wing.
    b.at(0, 0, 18.6, () => {
      b.mat('limestone').box(42, 8.4, 11.6, { skip: 'b' }).collideBox(42, 8.4, 11.6);
      if (b.lod < 2) moulding(b, rectOutline(42, 11.6), 7.9, 0.8);
      b.mat('lead').box(41.8, 0.2, 11.4, { y: 8.35, skip: 'b' });
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 10.4;
        b.at(x, 8.4, 0, () => {
          drum(b, { r: 4.5, h: 1, windows: 8, buttresses: false });
          b.at(0, 1, 0, () => leadDome(b, { r: 4.6, rise: 3.6, segments: 28 }));
        });
        if (b.lod < 2 || i % 2) b.at(x + 5.1, 8.4, 4.2, () => chimney(b, { h: 6.4, r: 0.85 }));
        if (b.lod < 2) b.mat('window', '#4d5a60').box(1.3, 2, 0.1, { x: x - 2.4, y: 3.6, z: 5.8 }).box(1.3, 2, 0.1, { x: x + 2.4, y: 3.6, z: 5.8 });
      }
    });
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
