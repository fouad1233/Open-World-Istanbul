import type { LandmarkBuilder } from '@contracts';
import { ottomanPier } from '@kit/waterfront/index.ts';

/** The Beşiktaş ferry pier for Kadıköy. The sea is at −Z. */
export default {
  build(b) {
    ottomanPier(b, { name: 'BEŞİKTAŞ' });
    if (b.lod === 2) b.mat('lead').cylinder(0.2, 3, { y: 10.2, segments: 4 }); // clock finial, lost by the preset far away
    // Stems for the four eave lamps of the preset, which otherwise hang in the air.
    if (b.lod === 0) for (const x of [-3.84, 3.84]) for (const z of [-7.5, 7.5]) b.mat('iron-black').cylinder(0.03, 1.6, { x, z, y: 3.75, segments: 5 });
  },
} satisfies LandmarkBuilder;
