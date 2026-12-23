import type { LandmarkBuilder } from '@contracts';
import { yali } from '@kit/houses/index.ts';

/** Mansion of Fehime Sultan beside the one of her sister Hatice; both sisters were daughters of Murad V. Origin: middle of the footprint, front (-Z) to the sea. Form from the kit, size from the map. */
export default {
  build(b) { yali(b, { w: 40, d: 20, floors: 3, color: '#e3d2ac', trim: '#fbf6ea', boathouse: 0, quay: 1.3, terrace: 4, seed: 1883 }); },
} satisfies LandmarkBuilder;
