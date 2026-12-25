import type { LandmarkBuilder } from '@contracts';
import { parishChurch } from '@kit/church/index.ts';

/** Greek Orthodox church of Saint Euphemia in the market (w694298362, about 17 x 18 m), door to −Z, small belfry at the left of the front. */
export default {
  build(b) {
    parishChurch(b, { width: 12.5, depth: 17, h: 8, community: 'greek' });
    b.at(-7, 0, -6.5, (t) => {
      t.mat('plaster', '#e3d3b4').box(2.6, 9, 2.6);
      for (const x of [-1, 1]) for (const z of [-1, 1]) t.mat('limestone').box(0.35, 2.2, 0.35, { x, y: 9, z });
      t.mat('limestone').box(2.8, 0.3, 2.8, { y: 11.2 });
      t.mat('lead').dome(1.35, { y: 11.5, rise: 1.3 });
      t.mat('brass', '#6b5330').cylinder(0.4, 0.6, { y: 9.7, top: 0.15 }).box(0.1, 0.9, 0.1, { y: 12.7 }).box(0.5, 0.1, 0.1, { y: 13.25 });
      t.mat('iron-black').cylinder(0.05, 1, { y: 10.25 });
      t.collideBox(2.6, 9, 2.6);
    });
  },
} satisfies LandmarkBuilder;
