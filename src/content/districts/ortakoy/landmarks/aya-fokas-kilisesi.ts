import type { LandmarkBuilder } from '@contracts';
import { bellTower, parishChurch, precinctWall } from '@kit/church/index.ts';

/** Greek Orthodox church of St Phocas, 1856: a plastered basilica with its bell tower beside the door. Origin: middle of the footprint, door to the west (-Z), apse to the east. */
export default {
  build(b) {
    b.mat('limestone', '#b8ab90').box(16.4, 2.6, 25.4, { y: -2.5, skip: 'b' });
    b.at(0, 0.1, 0.8, () => parishChurch(b, { width: 13.6, depth: 21.5, h: 8.6, community: 'greek', surface: ['plaster', '#e6cf9c'] }));
    b.at(-5.6, 0.1, -10.9, () => bellTower(b, { h: 16.5, w: 2.7, cap: 'cone', surface: ['limestone-pale', '#ddcfb0'], trim: ['marble', '#efe8da'], cross: 'latin' }));
    b.at(1.6, 0.1, -12.4, () => precinctWall(b, { length: 12.4, h: 2.8, gate: 2.4, open: true, surface: ['limestone', '#cbbd9e'] }));
  },
} satisfies LandmarkBuilder;
