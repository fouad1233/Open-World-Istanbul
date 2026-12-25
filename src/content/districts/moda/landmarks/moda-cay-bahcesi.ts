import type { LandmarkBuilder } from '@contracts';
import { teaGarden } from '@kit/waterfront/index.ts';

/** The tea garden terrace above the shore: plane trees, small tables, bulbs, kiosk at the land side; the sea is at −Z. */
export default {
  build(b) {
    const garden = (g: typeof b): void => teaGarden(g, { w: 34, d: 20, trees: 5, name: 'MODA ÇAY BAHÇESİ' });
    // the plane trees of the far level are lower than the near ones: stretched, so that the outline does not jump
    if (b.lod === 2) b.warp((x, y, z) => [x, y * 1.1, z], garden);
    else garden(b);
  },
} satisfies LandmarkBuilder;
