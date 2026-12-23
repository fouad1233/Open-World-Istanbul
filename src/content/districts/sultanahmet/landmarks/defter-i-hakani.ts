import type { LandmarkBuilder } from '@contracts';
import { nationalHall } from '@kit/palace/index.ts';

/**
 * Defter-i Hakani, the old land registry, 1908, by Vedat Tek: one of the first buildings of the national style, with pointed arches, tiles
 * and broad eaves. Outline 50.6 x 16.6 m from the map. Origin: middle; −Z looks across the Hippodrome.
 */
export default {
  build(b) {
    b.mat('limestone', '#c4baa6').box(50.4, 1.4, 15, { y: -1.4, skip: 'tb' });
    nationalHall(b, { w: 50, d: 14.8, floors: 1, towers: true, porch: 1, tiles: true });
  },
} satisfies LandmarkBuilder;
