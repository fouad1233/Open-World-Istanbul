import type { LandmarkBuilder } from '@contracts';
import { imperialMosque, type ImperialMosqueSpec } from '@kit/ottoman/mosques/imperial.ts';

/** Büyük Çamlıca Mosque (2019): 34 m dome, 72 m high, four minarets of 107.1 m at the hall and two of 90 m at the court.
 *  Origin: middle of the prayer hall; −Z is the court, towards north-north-west. */
const SPEC: ImperialMosqueSpec = {
  dome: { diameter: 34, height: 72, windows: 24 },
  hall: { width: 78, depth: 70, wall: 24 },
  semiDomes: { front: 2, left: 2, back: 2, right: 2 },
  cornerDomes: true,
  galleries: false,
  towers: { r: 4, rise: 0.7 },
  court: { width: 76, depth: 64, bays: [7, 6], columnH: 8, wallH: 13, portalH: 22 },
  minarets: [
    { at: 'front', side: 'both', height: 105, radius: 2.3, balconies: 3, style: 'fluted' },
    { at: 'back', side: 'both', height: 105, radius: 2.3, balconies: 3, style: 'fluted' },
    { at: 'court', side: 'both', height: 88, radius: 2.0, balconies: 2, style: 'fluted' },
  ],
  platform: 2,
  stone: 'limestone-pale',
};

export default {
  build(b) {
    imperialMosque(b, SPEC);
    // The plaza round the mosque, with the wide forecourt towards the city.
    b.mat('plaza-stone', '#d8d1c0').box(132, 0.5, 196, { y: -0.35, z: -38 });
    if (b.lod === 2) return;
    b.mat('marble');
    for (const s of [-1, 1]) b.at(s * 62, 0.15, -38, (c) => c.balustrade([[0, 0, -96], [0, 0, 96]], { h: 1.1, step: 0.8, post: 8 }));
    if (!b.detail) return;
    // Lamp masts and tulip beds along the way to the court gate.
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const z = -132 + i * 5.5;
      b.mat('grass').box(5, 0.4, 3.4, { x: s * 16, y: 0, z });
      for (let k = 0; k < 6; k++) b.mat('plastic', i % 2 ? '#c8323c' : '#e8c13a').sphere(0.14, { x: s * 16 - 2 + (k % 3) * 2, y: 0.6, z: z - 0.7 + Math.floor(k / 3) * 1.4, segments: 5 });
    }
  },
} satisfies LandmarkBuilder;
