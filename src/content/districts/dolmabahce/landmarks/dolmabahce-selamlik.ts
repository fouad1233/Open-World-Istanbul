import type { LandmarkBuilder } from '@contracts';
import { withParts } from '@kit/ottoman/index.ts';
import { seafrontPalace, sunburst } from '@kit/palace/index.ts';
import { entrancePavilion, PAIRS, palace, PALACE } from './parts/palace.ts';

/**
 * Selamlık, the state wing of Dolmabahçe (1843-1856, Garabed and Nigoğayos Balyan). Origin: middle of the sea front, on the line of its recessed walls;
 * -Z = sea (159 degrees), +X = garden and clock tower. Plan from the map outline, heights from photographs.
 */
const WIDE = 93.3, DEEP = 38;

export default {
  build(b) {
    withParts(b, undefined, (parts) => {
      seafrontPalace(b, palace([
        { w: 9.4, bays: 2, out: 4, top: 'crest' }, { w: 22.5, bays: 6 },
        { w: 29.1, bays: 7, out: 4, storeys: PAIRS, top: 'attic', portico: { w: 12, columns: 4 } },
        { w: 23, bays: 6 }, { w: 9.3, bays: 2, out: 4, top: 'crest' },
      ], DEEP), parts);
      // Medhal: the entrance of ambassadors looks over the garden with the swan pool.
      parts.at(b, { x: WIDE / 2 + 3.8, z: 18.3, ry: -Math.PI / 2 }, () => {
        entrancePavilion(b, parts, { w: 22.7, d: 9, storeys: [PALACE.storeys[0]!, { ...PALACE.storeys[1]!, between: 'none' }, { ...PALACE.storeys[2]!, between: 'pair' }], porch: 12.6, columns: 6 });
        if (b.lod < 2) b.at(0, 18.5, -0.2, () => sunburst(b, { r: 1.5, sprays: true, gilded: true }));
      });
    });
  },
} satisfies LandmarkBuilder;
