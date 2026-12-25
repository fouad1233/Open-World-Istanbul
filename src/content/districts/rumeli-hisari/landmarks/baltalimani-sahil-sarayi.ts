import type { LandmarkBuilder } from '@contracts';
import { MASONRY, palaceBlock } from '@kit/palace/index.ts';

/**
 * Baltalimanı Sahil Sarayı: the long white waterside palace of the 19th century, today the bone hospital.
 * The map has no footprint for it; size estimated. Origin: middle of the building; −Z is the front towards the water.
 */
const WHITE = { ...MASONRY.beylerbeyi, wall: { mat: 'plaster' as const, tint: '#f0ebdd' } };

export default {
  build(b) {
    const storeys = [
      { h: 4.6, window: { kind: 'segment' as const, w: 1.3, h: 2.4 }, sill: 0.9, course: 0.5 },
      { h: 4.8, window: { kind: 'pediment' as const, w: 1.3, h: 2.7 }, sill: 0.8, course: 0.8 },
    ];
    const wing = { w: 17, d: 15, stone: WHITE, crown: 'eaves' as const, storeys, back: { bays: 5, plain: true } };
    b.mirrorX(() => b.at({ x: 19.5 }, () => palaceBlock(b, { ...wing, front: { bays: 5 } })));
    b.at({ z: -1.2 }, () => palaceBlock(b, { ...wing, w: 22, d: 17.4, crown: 'balustrade', front: { bays: 7 }, left: { bays: 5 }, right: { bays: 5 } }));
    b.at({ y: 9.4 }, () => {
      b.mat('roof-tile', '#9a4a34');
      b.mirrorX(() => b.at({ x: 19.5 }, () => b.roof('hip', 17, 15, 3, { overhang: 0.5 })));
      b.at({ y: 1, z: -1.2 }, () => b.roof('hip', 19, 15, 3.4, { overhang: 0.2 }));
    });
    b.collideBox(56, 9.4, 16);
  },
} satisfies LandmarkBuilder;
