import type { LandmarkBuilder } from '@contracts';
import { windowSet } from '@kit/church/index.ts';

/** Feshane, the fez factory on the shore: one long low hall of six gabled sheds, rows of arched windows; way w240079129. */
const W = 130, D = 60, H = 8, SHEDS = 6;

export default {
  build(b) {
    b.mat('plaster', '#d8bd93').box(W, H, D, { skip: 'bt' }).collideBox(W, H, D);
    for (let i = 0; i < SHEDS; i++) {
      const w = W / SHEDS, x = -W / 2 + w * (i + 0.5);
      b.mat('roof-tile').roof('gable', D, w, 4.2, { x, y: H, ry: Math.PI / 2, overhang: 0.2 });
      b.mat('brick').box(w - 0.6, 0.5, 0.4, { x, y: H, z: -D / 2 - 0.05 });
    }
    b.mat('limestone').box(W + 0.4, 1.1, D + 0.4, { skip: 'bt' });
    if (b.lod < 2) {
      for (const [ry, len, off] of [[0, W, D / 2], [Math.PI, W, D / 2], [Math.PI / 2, D, W / 2], [-Math.PI / 2, D, W / 2]] as const) {
        b.at({ ry }, () => b.at({ z: -off - 0.05 }, () => {
          const n = Math.floor(len / 5.4);
          windowSet(b, { w: 2, h: 4, trim: ['brick', '#a8604a'], bars: [2, 4] }, Array.from({ length: n }, (_, k) => ({ x: (k - (n - 1) / 2) * 5.4, y: 2 })));
        }));
      }
    }
    b.sign('FESHANE', 12, 1.3, { x: 0, y: 6.3, z: -D / 2 - 0.4 });
    b.anchor('door.main', [0, 0, -D / 2 - 1.5], 0);
  },
} satisfies LandmarkBuilder;
