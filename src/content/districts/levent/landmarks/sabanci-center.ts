import type { LandmarkBuilder } from '@contracts';
import { FACADES, chamferPlan, rectPlan, tower } from '@kit/towers/index.ts';
import { place } from './parts/place.ts';

/** Sabancı Center: two towers of pale granite stripes and dark glass (157 m and 140 m), each two octagonal halves round a taller core.
 *  Origin between the towers, −Z north. Footprints from the map (w906490071–77). */
const O = [41.084957, 29.010272] as const;
const SKIN = FACADES.stripes;

export default {
  build(b) {
    const towers = [[41.085213, 29.010095, 38, 157], [41.084704, 29.010479, 33, 140]] as const;
    for (const [lat, lon, floors, top] of towers) {
      place(b, O, lat, lon, 329, (c) => {
        if (c.lod) {
          c.mat('granite', '#c4c2bb').box(21, floors * 3.9, 45).mat('curtain-wall', '#4a5a63').box(21.4, floors * 3.9 - 4, 30).box(12, top - floors * 3.9, 8, { y: floors * 3.9 });
          return;
        }
        for (const side of [-12, 12]) c.at(0, 0, side, (d) => { tower(d, { plan: chamferPlan(24, 21, 6), floors: floors - 4, facade: SKIN, crown: 'steps' }); });
        const core = tower(c, { plan: rectPlan(21, 13), floors, facade: SKIN, lobby: false, crown: 'flat' }).height;
        c.mat('granite', '#c4c2bb').box(12, Math.max(top - core, 1), 8, { y: core });
      });
    }
    place(b, O, 41.084957, 29.010272, 318, (c) => {
      if (c.lod === 2) c.mat('travertine').box(55, 14, 46, { x: 15.5 });
      // Its western end gives way to the streets of the estate.
      else c.at(15.5, 0, 0, (d) => { tower(d, { plan: rectPlan(55, 46), floors: 3, floorHeight: 4.6, facade: 'grid', lobby: false, crown: 'flat' }); });
    });
  },
} satisfies LandmarkBuilder;
