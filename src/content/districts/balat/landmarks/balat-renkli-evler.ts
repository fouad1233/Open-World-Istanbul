import type { LandmarkBuilder } from '@contracts';
import { laundryLine, rowHouse } from '@kit/houses/index.ts';

/** The painted row of Merdivenli Yokuş: five narrow houses on map ways w527365787–794, fronts on z = -6.5, washing strung across the lane. */
const HOUSES = [
  { w: 4.4, floors: 3, color: '#3f7f8f', bay: 'wide' }, { w: 4.8, floors: 4, color: '#e3a13a', bay: 'narrow' },
  { w: 4.2, floors: 3, color: '#c9533f', bay: 'narrow' }, { w: 4.6, floors: 3, color: '#8aa66b', bay: 'wide' },
  { w: 4.4, floors: 4, color: '#d88a8a', bay: 'narrow' },
] as const;

export default {
  build(b) {
    let x = -HOUSES.reduce((sum, h) => sum + h.w, 0) / 2;
    HOUSES.forEach((h, i) => {
      b.at({ x: x + h.w / 2 }, () => rowHouse(b, { ...h, d: 13, wear: 0.3, seed: 311 + i, shop: i === 3 ? 'CUMBA KAHVE' : false, laundry: i % 2 === 0, roof: i % 2 ? 'tile' : 'parapet' }));
      x += h.w;
    });
    // Washing hung along the fronts, between the first and the second floor.
    if (b.lod === 0) for (const [at, y, seed] of [[-10, 6.2, 3], [-1, 5.9, 5], [6, 6.4, 7]] as const) laundryLine(b, { from: [at, y, -7.3], to: [at + 4.4, y + 0.15, -7.3], seed });
    b.anchor('photo.1', [0, 0, -15], Math.PI);
  },
} satisfies LandmarkBuilder;
