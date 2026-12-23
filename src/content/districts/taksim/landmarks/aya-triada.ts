import type { LandmarkBuilder } from '@contracts';
import { archWindow, neoByzantineChurch } from '@kit/church/index.ts';

/**
 * Hagia Triada (P. Kampanakis, 1880), the first church of the city with a real dome after 1453. Origin: under the dome, floor level. -Z = Meşelik street (west).
 * Footprint 28 x 36 m, dome 12 m across from the map; the ground falls 3 m to the apse, so the house stands on a socle.
 */
export default {
  build(b) {
    b.mat('ashlar-rough', '#b3a78f').box(25, 5.2, 33, { y: -5, z: 1 }).collideBox(25, 5.2, 33, { y: -5, z: 1 });
    b.at(0, 0.2, 0, () => neoByzantineChurch(b, { width: 24.4, depth: 31, domeR: 6.2, surface: ['limestone', '#cdc2ad'] }));
    // The kit builds a brick apse; here it is stone like the rest.
    b.at({ y: 0.2, z: 15.4, ry: Math.PI }, (c) => {
      c.mat('limestone', '#cdc2ad').cylinder(6, 11.3, { segments: 12, flat: true }).mat('limestone-pale', '#e4ddcb').cylinder(6.25, 0.5, { y: 11.2, segments: 12, flat: true }).mat('lead').dome(6.1, { y: 11.7, rise: 4.4, segments: 24 });
      c.ring(7, 0, (d) => { for (const y of [1.8, 6.8]) archWindow(d, { w: 1.2, h: 3, trim: ['limestone-pale', '#e4ddcb'] }, 0, y, -5.83); }, { start: -Math.PI / 2, sweep: Math.PI * 7 / 6 });
    });
    if (b.lod < 2) {
      b.mat('granite', '#aaa396').box(16, 0.2, 5, { y: -0.1, z: -19 }).box(18, 0.2, 7, { y: -0.3, z: -19.5 });
    }
    b.light([0, 5, -22], { color: '#ffdcae', intensity: 240, range: 20, when: 'night' });
    b.anchor('photo.1', [0, 0, -30], Math.PI);
  },
} satisfies LandmarkBuilder;
