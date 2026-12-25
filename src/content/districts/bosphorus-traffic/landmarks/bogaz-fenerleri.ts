import type { LandmarkBuilder } from '@contracts';
import { buoy, radarTower } from '@kit/waterfront/index.ts';

/**
 * The entrance of the strait as a pilot sees it: a radar tower of the vessel traffic service on a concrete caisson, with a red and a
 * green buoy line leading north (−Z) and a yellow one for the waiting area. The water is y = 0.
 */
export default {
  build(b) {
    b.mat('concrete').cylinder(7, 3.2, { y: -1, segments: 16 }).collideCylinder(7, 3.2, { y: -1 });
    b.at(0, 2.2, 0, (c) => radarTower(c, { h: 22, hut: true }));
    for (let i = 0; i < 3; i++) {
      const z = -30 - i * 45;
      b.at(-28, 0, z, (c) => buoy(c, { kind: 'port', number: String(2 * i + 2), s: 2 }));
      b.at(28, 0, z, (c) => buoy(c, { kind: 'starboard', number: String(2 * i + 1), s: 2 }));
    }
    b.at(0, 0, 45, (c) => buoy(c, { kind: 'special', s: 2 }));
    b.light([0, 26, 0], { color: '#ff4434', intensity: 300, range: 30, when: 'night' });
  },
} satisfies LandmarkBuilder;
