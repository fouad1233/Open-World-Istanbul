import type { LandmarkBuilder, Vec3 } from '@contracts';
import { valensAqueduct } from '@kit/fortress/index.ts';

/**
 * Aqueduct of Valens (368 AD) over Atatürk Boulevard. Origin in the boulevard, +X runs 303° (north-west) up to the Fatih hill.
 * The crest is level (about 61 m above the sea); the second number is the height of the ground above the boulevard (33 m), from the map.
 */
const GROUND: ReadonlyArray<readonly [number, number]> = [[-300, 8.5], [-272, 7.6], [-204, 6.5], [-136, 6], [-68, 5.8], [-24, 0], [24, 0], [68, 10.2], [136, 14.3], [204, 17], [272, 22.5]];
const PATH: readonly Vec3[] = GROUND.map(([x, y]) => [x, y, 0]);

export default {
  build(b) {
    if (b.lod === 2) {
      // On the horizon only the crest, the piers and the line of the middle cornice count.
      b.mat('limestone', '#b3a488');
      for (let x = -298; x < 270; x += 19) { const y = x > 100 ? Math.min(22, 8 + (x - 100) / 11) : 3; b.box(7, 28 - y, 5.6, { x, y }); }
      b.box(580, 3, 5.8, { x: -14, y: 25 }).box(430, 2.4, 6, { x: -85, y: 14 });
    } else valensAqueduct(b, { path: PATH, crest: 28, thickness: 5.6, ivy: 0, lights: false, bay: b.lod === 0 ? 7.7 : 12 });
    for (const [x, y] of GROUND) if (x % 68 === 0) b.light([x, y + 0.6, -5], { color: '#ffc987', intensity: 380, range: 32, when: 'night' });
    b.anchor('photo.1', [-10, 0, -60], Math.PI).anchor('photo.2', [-90, 6, 30], 0);
  },
} satisfies LandmarkBuilder;
