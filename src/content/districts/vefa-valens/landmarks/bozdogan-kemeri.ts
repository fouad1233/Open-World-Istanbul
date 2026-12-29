import type { LandmarkBuilder, Vec3 } from '@contracts';
import { valensAqueduct } from '@kit/fortress/index.ts';

/**
 * Aqueduct of Valens (368 AD) over Atatürk Boulevard. Origin in the boulevard, +X runs 303° (north-west) up to the Fatih hill.
 * The crest is level (about 61 m above the sea); the second number is the height of the ground above the boulevard (33 m), from the map.
 */
const GROUND: ReadonlyArray<readonly [number, number]> = [
  [-300, 8.9], [-280, 8], [-260, 7.3], [-240, 6.9], [-220, 6.6], [-200, 6.5], [-180, 6.2], [-160, 6.1], [-140, 6], [-120, 6.1], [-100, 5.9], [-80, 6.1], [-60, 5.8], [-40, 4.9], [-20, 0.1],
  [0, 0.3], [20, 1.1], [40, 7.5], [60, 9.5], [80, 11.4], [100, 12.5], [120, 13.4], [140, 14.5], [160, 15.7], [180, 16.8], [200, 17.2], [220, 16.3], [240, 18.5], [260, 21.2], [272, 22.2],
];
const PATH: readonly Vec3[] = GROUND.map(([x, y]) => [x, y, 0]);
/** Where the streets of the map cross, with half a metre to spare: from, to in X. */
const STREETS: ReadonlyArray<readonly [number, number]> = [
  [-90.3, -84.3], [-27.5, -22.5], [-18.6, -12.9], [-10.9, -5.8], [-4.1, 1], [4.8, 9.9], [12.8, 17.8], [108.3, 113.2], [163.8, 168.8], [224.9, 231],
];

export default {
  build(b) {
    if (b.lod === 2) {
      // On the horizon only the crest, the piers and the line of the middle cornice count.
      b.mat('limestone', '#b3a488');
      for (let x = -298; x < 270; x += 19) { const y = x > 40 ? Math.min(22, 6 + x / 14) : 3; b.box(7, 28 - y, 5.6, { x, y }); }
      b.box(580, 3, 5.8, { x: -14, y: 25 }).box(430, 2.4, 6, { x: -85, y: 14 });
    } else valensAqueduct(b, { path: PATH, ways: STREETS.map(([a, e]) => [a + 300, e + 300] as const), crest: 28, thickness: 5.6, ivy: 0, lights: false, bay: b.lod === 0 ? 7.7 : 12 });
    for (const [x, y] of GROUND) if (x % 80 === 0) b.light([x, y + 0.6, -5], { color: '#ffc987', intensity: 380, range: 32, when: 'night' });
    b.anchor('photo.1', [-10, 0, -60], Math.PI).anchor('photo.2', [-90, 6, 30], 0);
  },
} satisfies LandmarkBuilder;
