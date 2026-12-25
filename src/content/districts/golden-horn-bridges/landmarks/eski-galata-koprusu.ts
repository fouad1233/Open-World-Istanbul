import type { LandmarkBuilder } from '@contracts';
import { pontoonBridge, straightDeck } from '@kit/bridges/index.ts';
import { pontoon } from '@kit/waterfront/index.ts';

/**
 * A piece of the old Galata Bridge (1912, burnt 1992), moored up the Golden Horn, and the jetty of the rowing clubs beside it with their skiffs.
 * Origin at sea level under the middle of the old deck; the deck runs along x.
 */
const deck = straightDeck(72, 22, { y: 4.2 });

export default {
  build(b) {
    pontoonBridge(b, deck, { pontoons: 4, from: 6, to: 66, water: 0, color: '#4f4a45' });
    b.at({ x: 0, z: -34 }, () => pontoon(b, { length: 36, w: 3.2 }));
    if (b.lod === 2) return;
    for (let i = 0; i < 6; i++) b.at({ x: -15 + i * 6, y: 0, z: -29, ry: 0 }, () => {
      // A racing shell: a needle of a hull with two riggers and the oars across.
      b.mat('wood-painted', i % 2 ? '#e8e6df' : '#d9a441').extrude([[0, -5], [0.28, -2], [0.28, 2], [0, 5], [-0.28, 2], [-0.28, -2]], 0.32, { y: 0.06 });
      if (b.lod) return;
      b.mat('metal-painted', i % 3 ? '#1f4f8c' : '#b23b33');
      for (const z of [-1, 1]) {
        b.box(1.5, 0.05, 0.08, { y: 0.4, z });
        b.box(4.2, 0.04, 0.05, { y: 0.45, z: z + 0.25 });
      }
    });
  },
} satisfies LandmarkBuilder;
