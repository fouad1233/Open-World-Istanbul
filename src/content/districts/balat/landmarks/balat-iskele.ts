import type { LandmarkBuilder } from '@contracts';
import { landingStage } from '@kit/waterfront/index.ts';

/** Balat landing on the Golden Horn: the open stage with its name, the sea side towards -Z. */
export default {
  build(b) {
    landingStage(b, { name: 'BALAT' });
    // A small waiting shelter on the shore side of the stage.
    for (const x of [-2.6, 2.6]) for (const z of [0.6, 3]) b.mat('wood-dark').box(0.18, 3, 0.18, { x, z });
    b.mat('roof-tile').roof('hip', 6, 3.4, 1.2, { y: 3, z: 1.8, overhang: 0.3 });
  },
} satisfies LandmarkBuilder;
