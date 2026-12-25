import type { LandmarkBuilder } from '@contracts';
import { yali } from '@kit/houses/index.ts';

/** Mansion of Hatice Sultan at the foot of the bridge: three white timber storeys over the quay. Origin: middle of the footprint, front (-Z) to the sea. Form from the kit, size from the map. */
export default {
  build(b) { yali(b, { w: 32, d: 19, floors: 3, color: '#efe9da', trim: '#ffffff', boathouse: 0, quay: 1.3, terrace: 4, seed: 1884 }); },
} satisfies LandmarkBuilder;
