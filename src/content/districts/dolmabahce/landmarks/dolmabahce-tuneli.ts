import type { LandmarkBuilder } from '@contracts';
import { tunnelPortal } from '@kit/bridges/index.ts';

/**
 * South portal of the Bomonti-Dolmabahçe Tunnel. Origin: between the two tubes on the road; -Z looks out to the valley (99 degrees, along the roads of the map).
 * The ground of the game has no holes: the valley floor is levelled by the terrain patch and a planted lid closes the gap to the hillside.
 */
/** The two roads of the map run 24 m apart. */
const HALF = 20.2, DEPTH = 22, LID = 8.6;

export default {
  build(b) {
    tunnelPortal(b, { tubes: 2, w: 9.5, h: 6.4, gap: 15, style: 'concrete', name: 'DOLMABAHÇE TÜNELİ', depth: DEPTH, signals: ['green', 'red'] });
    b.mat('concrete', '#b9b5ab').box(0.5, LID, DEPTH, { x: HALF, z: DEPTH / 2 + 0.6, skip: 'b' }).box(0.5, LID, DEPTH, { x: -HALF, z: DEPTH / 2 + 0.6, skip: 'b' });
    b.mat('grass').box(HALF * 2 - 0.5, 0.9, DEPTH + 6, { y: LID - 0.7, z: DEPTH / 2 + 4 });
    if (b.lod === 2) return;
    b.mat('leaves', '#4f6b34').repeat(12, [3.1, 0, 0], () => b.sphere(1.25, { x: -17, y: LID + 0.5, z: 2.6, squash: 0.75, segments: 7 }));
  },
} satisfies LandmarkBuilder;
