import type { LandmarkBuilder } from '@contracts';
import { FACADES, rectPlan, roundedPlan, tower } from '@kit/towers/index.ts';
import { place } from './parts/place.ts';

/** 42 Maslak: two 42-storey towers with white balcony bands over a low shopping podium, 148–167 m according to the source.
 *  Origin between the towers, −Z north. Footprints from the map (w1015396097, w1337733147, w1015396096). */
const O = [41.113295, 29.020648] as const;

export default {
  build(b) {
    for (const [lat, lon, h] of [[41.113603, 29.020895, 303], [41.112987, 29.020402, 302]] as const) {
      place(b, O, lat, lon, h, (c) => {
        tower(c, { plan: roundedPlan(43, 39), floors: 42, floorHeight: 3.6, facade: c.lod ? FACADES.bands : FACADES.residence, mechanical: [0.5], crown: { kind: 'screen', h: 7, glow: '#ffd9a0' }, lobby: { h: 9, name: '42 MASLAK' } });
      });
    }
    place(b, O, 41.11283, 29.02106, 123, (c) => {
      if (c.lod === 2) c.mat('curtain-wall', '#7a8f9b').box(56, 9, 24);
      // Two floors only: Ahi Evran Caddesi runs at the level of its roof.
      else tower(c, { plan: rectPlan(56, 24), floors: 2, floorHeight: 4.5, facade: 'unitised', lobby: false, crown: 'flat' });
    });
  },
} satisfies LandmarkBuilder;
