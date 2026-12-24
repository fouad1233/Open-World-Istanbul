import type { LandmarkBuilder } from '@contracts';
import { basinFountain, crystalLamp, parterre, swan } from '@kit/palace/index.ts';

/** Has Bahçe, the garden with the swan pool between Treasury Gate and state wing. The basin covers the pond of the map, which runs dry on levelled ground; origin = its middle, -Z = sea (159 degrees). */
export default {
  build(b) {
    basinFountain(b, { r: 12, tiers: 3, swans: 12 });
    if (b.lod === 2) return void b.mat('marble').cone(1.6, 4.8, { segments: 5 });
    // Clipped hedges in the four corners, flowers in the colours of the season.
    const beds: ReadonlyArray<readonly [number, number, string[]]> = [[25, -22, ['#c8324a', '#f1e9d8']], [-25, -22, ['#e8b23a', '#c8324a']], [25, 22, ['#8a4fa3', '#f1e9d8']], [-25, 22, ['#e86a8a', '#e8b23a']]];
    for (const [x, z, flowers] of beds) b.at(x, 0, z, () => parterre(b, { w: 16, d: 11, flowers }));
    for (const [x, z] of [[17, 0], [-17, 0], [0, 17], [0, -17]] as const) {
      b.at({ x, z, ry: Math.atan2(-x, -z) }, () => crystalLamp(b, { arms: 4, light: z !== 0 }));
      for (const s of [1, -1]) b.at({ x: x + (z ? s * 3 : 0), z: z + (x ? s * 3 : 0), ry: Math.atan2(-x, -z) }, () => {
        b.mat('marble').box(0.8, 0.7, 0.8, { skip: 'b' }).collideBox(0.8, 1.6, 0.8);
        b.at(0, 0.7, 0, () => swan(b, { h: 1.1 }));
      });
    }
    b.anchor('photo.1', [0, 0, 20], 0).anchor('photo.2', [21, 0, 0], Math.PI / 2);
  },
} satisfies LandmarkBuilder;
