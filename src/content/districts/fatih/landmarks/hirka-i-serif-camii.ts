import type { LandmarkBuilder } from '@contracts';
import { facade, leadDome, minaret, tomb } from '@kit/ottoman/index.ts';

/** Hırka-i Şerif Mosque (1851): octagonal empire hall in pale stone under one dome, two slender minarets, the sultan's wing in front. Built for the cloak of the Prophet. Footprint 38 x 37 m (w499944875). */
const R = 11.5, H = 13;

export default {
  build(b) {
    const side = 2 * R * Math.tan(Math.PI / 8);
    b.ring(8, R, (c) => {
      facade(c, {
        length: side, h: H, thickness: 0.8, stone: 'limestone-pale', collide: false,
        rows: [{ kind: 'tall', w: 1.7, h: 3.4, y: 2.2, count: 3 }, { kind: 'tall', w: 1.7, h: 3.2, y: 7.6, count: 3 }],
      });
      c.mat('marble').box(side + 0.6, 0.6, 0.9, { y: H - 0.2 });
      if (c.detail) for (const x of [-side / 2, side / 2]) c.box(0.7, H - 0.4, 0.5, { x, z: -0.15 });
    });
    b.collideCylinder(R * 1.03, H);
    b.mat('lead').cylinder(R * 0.98, 1.2, { y: H + 0.3, segments: 8 });
    b.mat('limestone-pale').cylinder(9.2, 2.2, { y: H + 1.4, segments: 16 });
    b.at(0, H + 3.6, 0, () => leadDome(b, { r: 9.2, rise: 6.4 }));
    b.mat('gold').cylinder(0.16, 2.6, { y: H + 9.9, segments: 6 });
    // Entrance wing with the lodge of the sultan.
    b.at({ z: -15 }, () => {
      facade(b, {
        length: 24, h: 9.6, thickness: 0.8, stone: 'limestone-pale', collide: false,
        doors: [{ x: 0, w: 2.6, h: 4 }],
        rows: [{ kind: 'tall', w: 1.4, h: 2.6, y: 1.4, count: 7, skip: (i) => i === 3 }, { kind: 'tall', w: 1.4, h: 2.4, y: 5.8, count: 7 }],
      });
      b.mat('limestone-pale').box(24, 9.6, 5, { z: 3.4 });
      b.mat('marble').box(25, 0.5, 6.6, { y: 9.5, z: 2.6 });
      b.mat('lead').roof('hip', 25, 6.6, 1.6, { y: 10, z: 2.6 });
      b.collideBox(24, 9.6, 6, { z: 3 });
    });
    for (const x of [-14.5, 14.5]) b.at(x, 0, -10, () => minaret(b, { height: 34, radius: 0.95, balconies: 1 }));
    b.at({ x: 15, z: 11 }, () => tomb(b, { sides: 8, r: 3 }));
    b.light([0, 4, -20], { color: '#ffd9a0', intensity: 110, range: 16, when: 'night' });
    b.anchor('photo.1', [0, 0, -40], Math.PI).anchor('door.main', [0, 0, -16.5]);
  },
} satisfies LandmarkBuilder;
