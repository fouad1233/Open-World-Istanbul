import type { LandmarkBuilder } from '@contracts';
import { street, timberHouse, type TimberHouseOptions } from '@kit/houses/index.ts';

interface Plot extends TimberHouseOptions { x: number; /** Street front. */ front: number; w: number; d: number; /** Ground above the origin. */ y: number; north: boolean }

/** Plots of the map along Kayserili Ahmetpaşa Sokağı; the lane falls to the west (+X). */
const PLOTS: readonly Plot[] = [
  { x: -17.7, front: 10.1, w: 7, d: 12.4, y: 3, north: true, floors: 3, overhang: 'bay', wear: 0.92, lattice: true, seed: 11, base: 'brick' },
  { x: -8.6, front: 9, w: 9, d: 14, y: 2.2, north: true, floors: 3, overhang: 'full', color: '#a9482f', trim: '#efe3cc', wear: 0.25, attic: true, seed: 5, base: 'stone' },
  { x: 0.1, front: 9.8, w: 7, d: 13.4, y: 1.4, north: true, floors: 3, overhang: 'bay', color: '#c9a45c', wear: 0.3, seed: 8, base: 'plaster' },
  { x: 8.6, front: 8.3, w: 9.2, d: 14, y: 0.6, north: true, floors: 2, overhang: 'side', wear: 0.95, seed: 21, base: 'brick' },
  { x: -18.6, front: 2.6, w: 11.4, d: 7.6, y: 3.1, north: false, floors: 3, overhang: 'bay', color: '#7c8f86', trim: '#f1ead8', wear: 0.3, attic: true, seed: 14, base: 'stone' },
  { x: -8.2, front: 3, w: 7.5, d: 8.8, y: 2.1, north: false, floors: 2, overhang: 'full', wear: 0.88, lattice: true, seed: 3, base: 'brick' },
  { x: 0.5, front: 2.4, w: 7.6, d: 10.2, y: 1, north: false, floors: 3, overhang: 'bay', color: '#6b3f2c', trim: '#e9dcc2', wear: 0.4, seed: 17, base: 'plaster' },
];

/**
 * Timber houses of Süleymaniye: half of them restored by the city's timber workshop, half of them grey and leaning on each other.
 * Origin: on the lane; −Z looks south across it.
 */
export default {
  build(b) {
    street(b, () => {
      for (const { x, front, y, north, ...house } of PLOTS) b.at({ x, y, z: front + (north ? house.d / 2 : -house.d / 2), ry: north ? 0 : Math.PI }, () => {
        b.mat('ashlar-rough', '#8f8573').box(house.w - 0.05, 2.4, house.d - 0.05, { y: -2.4, skip: 'tb' });
        timberHouse(b, house);
      });
    });
  },
} satisfies LandmarkBuilder;
