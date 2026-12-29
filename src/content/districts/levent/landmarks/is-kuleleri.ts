import type { LandmarkBuilder } from '@contracts';
import { FACADES, chamferPlan, mast, rectPlan, tower } from '@kit/towers/index.ts';
import { place } from './parts/place.ts';

/** İş Towers: one 181 m tower with a stepped top and two 117 m ones on a shared glass podium. Origin: middle of the tall tower, −Z north.
 *  Heights from encyclopaedic sources, footprints from the map (w829881961, w829881968, w829881973, w156828999). */
const O = [41.083041, 29.011495] as const;
const SKIN = { ...FACADES.bands, glass: '#6d8796', belts: { h: 1.15, d: 0.28, mat: 'metal-painted', tint: '#d4d9da' } };

export default {
  build(b) {
    place(b, O, 41.08277, 29.011909, 328, (c) => {
      if (c.lod === 2) c.mat('curtain-wall', '#6d8796').box(80, 22, 138, { z: -3 });
      // Ends short of the lanes at both ends.
      else c.at(0, 0, -3, (d) => void tower(d, { plan: rectPlan(80, 138), floors: 5, floorHeight: 4.4, facade: 'unitised', lobby: false, crown: 'flat' }));
    });
    let roof = 0;
    place(b, O, O[0], O[1], 286, (c) => {
      roof = tower(c, { plan: chamferPlan(46, 46, 13), floors: 40, floorHeight: 3.9, facade: SKIN, setbacks: [{ at: 0.82, inset: 3 }, { at: 0.91, inset: 3 }], mechanical: [0.45], crown: 'steps' }).height;
      c.at(0, roof - 0.5, 0, (d) => { mast(d, { h: 181.5 - roof }); });
    });
    for (const [lat, lon] of [[41.082377, 29.012578], [41.082739, 29.012272]] as const) {
      place(b, O, lat, lon, 328, (c) => {
        if (c.lod === 2) c.mat('curtain-wall', '#6d8796').box(27, 117, 27);
        else tower(c, { plan: chamferPlan(29, 29, 8), floors: 27, facade: SKIN, setbacks: [{ at: 0.86, inset: 2.5 }], crown: 'steps' });
      });
    }
  },
} satisfies LandmarkBuilder;
