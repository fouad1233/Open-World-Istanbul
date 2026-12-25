import type { LandmarkBuilder } from '@contracts';
import { squareFountain } from '@kit/ottoman/index.ts';

/** Tophane Fountain (1732): marble square fountain with wide eaves, the type of Ahmed III. */
export default {
  build(b) {
    squareFountain(b, { size: 8.4, eave: 2.1 });
    if (b.lod > 0) b.mat('lead').cylinder(0.14, 3.2, { y: 7.1, segments: 4 }); // finial, lost by the kit far away
  },
} satisfies LandmarkBuilder;
