import type { LandmarkBuilder } from '@contracts';
import { stadium, STADIUMS } from '@kit/stadium/index.ts';

/** The kit preset is 210 m long, the footprint of the map 201 m. */
const SCALE = 0.955;

/** The football ground on the Kurbağalıdere: four steep stands in yellow and navy under trussed roofs. Long axis on X. */
export default {
  build(b) {
    b.at({ s: SCALE }, (s) => stadium(s, STADIUMS.kadikoy));
    // posts under the two screens; on the horizon the mast tips keep the height
    if (b.lod < 2) for (const x of [-65.8, 65.8]) for (const z of [-6, 6]) b.mat('iron-black').box(0.4, 23.6, 0.4, { x, z });
    else for (const x of [-60, 60]) for (const z of [-40, 40]) b.mat('metal-painted', '#14285c').box(1.2, 37, 1.2, { x, z });
  },
} satisfies LandmarkBuilder;
