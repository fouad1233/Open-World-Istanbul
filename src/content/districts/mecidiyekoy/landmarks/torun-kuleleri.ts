import type { LandmarkBuilder } from '@contracts';
import { FACADES, rectPlan, roundedPlan, tower } from '@kit/towers/index.ts';
import { place } from './parts/place.ts';

/** Torun Center: three towers of 40-odd storeys with rounded corners on the site of the old stadium, over a low podium.
 *  Origin between them, −Z north. Footprints from the map (w728793798, -799, -801). */
const O = [41.065217, 28.999175] as const;

export default {
  build(b) {
    const towers = [[41.065037, 28.999056, 40, 38, FACADES.residence], [41.06513, 28.999955, 48, 34, FACADES.residence], [41.065483, 28.998413, 52, 25, { ...FACADES.fins, glass: '#3f6076' }]] as const;
    for (const [lat, lon, w, d, facade] of towers) {
      place(b, O, lat, lon, 0, (c) => {
        if (c.lod === 2) c.mat('curtain-wall', '#8b9ea8').box(w * 0.92, 171, d * 0.92);
        else tower(c, { plan: c.lod ? rectPlan(w * 0.92, d * 0.92) : roundedPlan(w, d), floors: 43, floorHeight: 3.65, facade: c.lod ? FACADES.unitised : facade, mechanical: c.lod ? [] : [0.5], crown: { kind: 'screen', h: 6, glow: '#cfe4ff' } });
      });
    }
    place(b, O, 41.06465, 28.99915, 0, (c) => {
      if (c.lod) c.mat('curtain-wall', '#7a8f9b').box(120, 15, 30);
      else tower(c, { plan: rectPlan(120, 30), floors: 3, floorHeight: 5, facade: 'unitised', lobby: false, crown: 'flat' });
    });
    b.sign('TORUN CENTER', 22, 2.6, { x: -4, y: 10, z: 47.9, ry: Math.PI, background: '#20252b', color: '#ffffff', glow: 1 });
  },
} satisfies LandmarkBuilder;
