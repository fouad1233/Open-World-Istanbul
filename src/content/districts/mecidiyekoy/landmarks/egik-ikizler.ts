import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { FACADES, chamferPlan, tower } from '@kit/towers/index.ts';
import { place } from './parts/place.ts';

/** The leaning twin towers of Mecidiyeköy: a residence and an office tower, about 145 m and 155 m, whose profiles tip away from each
 *  other over one low mall. Origin between the two, −Z north. Footprints from the map (w1222286465, w1455454989). */
const O = [41.068472, 28.992331] as const;

/** A tower whose top outline is shifted by `lean` metres along x. */
function leaning(b: ModelBuilderApi, w: number, d: number, floors: number, floorHeight: number, lean: number, glass: string): void {
  if (b.lod === 2) {
    b.warp({ lean: [lean / (floors * floorHeight + 16), 0] }, (c) => c.mat('curtain-wall', glass).box(w, floors * floorHeight + 16, d));
    return;
  }
  const plan = chamferPlan(w, d, 8), top = plan.map(([x, z]): [number, number] => [x + lean, z]);
  tower(b, { plan, top, floors, floorHeight, facade: { ...FACADES.bands, glass }, crown: { kind: 'screen', h: 8, glow: '#bfe0ff' } });
}

export default {
  build(b) {
    place(b, O, 41.067882, 28.992385, 0, (c) => { leaning(c, 24, 52, 37, 3.65, 15, '#5f7f92'); });
    place(b, O, 41.069061, 28.992277, 0, (c) => { leaning(c, 22, 42, 36, 3.9, -16, '#45667d'); });
  },
} satisfies LandmarkBuilder;
