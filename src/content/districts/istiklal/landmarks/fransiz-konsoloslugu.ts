import type { LandmarkBuilder } from '@contracts';
import { ironGate } from '@kit/church/index.ts';
import { archFrame, SURF, pediment } from '@kit/church/shapes.ts';

/**
 * Street portal of the French Consulate General and its cultural institute, once a plague hospital of 1719. The low houses round the court stay as the map
 * draws them; this is the gate that tells you where you are. Origin: on the wall line; -Z looks to İstiklal.
 */
export default {
  build(b) {
    b.mat('limestone', '#ddd0b4');
    for (const q of [1, -1]) b.box(2.6, 7.4, 1.6, { x: q * 3, skip: 'b' }).collideBox(2.6, 7.4, 1.6, { x: q * 3 });
    b.box(3.4, 2.4, 1.6, { y: 5 });
    b.mat('limestone-pale').box(9.2, 0.45, 2.1, { y: 7.4 });
    pediment(b, 9.2, 1.9, 0, 7.85, -0.85);
    b.mat('lead').roof('gable', 9.2, 1.7, 1.9, { y: 7.85 });
    if (b.lod < 2) {
      b.at(0, 0, -0.8, (c) => archFrame(c, 3.4, 5, 'round', 0.4, 0.2));
      b.at(0, 0, 0.2, (c) => ironGate(c, 3.3, 3.4, { open: true, gilded: true }));
      b.mat(SURF.pale[0]).box(0.5, 6.6, 0.2, { x: 4, y: 0.6, z: -0.85 }).box(0.5, 6.6, 0.2, { x: -4, y: 0.6, z: -0.85 });
      b.sign('INSTITUT FRANÇAIS', 5.2, 0.55, { y: 6.1, z: -0.84, background: '#e9dfc8', color: '#27407a', font: 'serif' });
      b.at({ x: 3, y: 5.2, z: -0.8, rx: -0.6 }, () => {
        b.mat('steel').cylinder(0.035, 3, { segments: 6 });
        for (const [i, c] of ['#22408c', '#f4f4f0', '#c8202c'].entries()) b.mat('fabric', c).box(0.5, 1, 0.03, { x: 0.27 + i * 0.5, y: 1.9 });
      });
    }
    b.light([0, 4.2, -2], { color: '#ffdca0', intensity: 60, range: 10, when: 'night' });
  },
} satisfies LandmarkBuilder;
