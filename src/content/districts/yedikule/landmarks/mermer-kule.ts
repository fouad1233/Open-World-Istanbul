/** Marble Tower, where the land walls met the sea walls. Lower half cased in marble. */
import type { LandmarkBuilder } from '@contracts';
import { curtainWall, wallTower } from '@kit/fortress/index.ts';

export default {
  build(b) {
    wallTower(b, { shape: 'square', w: 12, h: 13, style: 'marble', decay: 0.2, windows: 1, battlements: false, seed: 5 });
    b.at(0, 13, 0, () => wallTower(b, { shape: 'square', w: 10.5, h: 11, style: 'theodosian', decay: 0.45, footing: 0, seed: 6 }));
    curtainWall(b, { path: [[18, 0, 3], [6, 0, 3]], h: 6, thickness: 3, decay: 0.7, ivy: 0.4 });
  },
} satisfies LandmarkBuilder;
