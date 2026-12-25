import type { LandmarkBuilder } from '@contracts';
import { footbridge, straightDeck } from '@kit/bridges/index.ts';

/** Mecidiyeköy metrobus stop: a long platform under a flat roof in the middle of the D100 and the footbridge that leads down to it.
 *  Origin: middle of the platform, −Z north, the road runs east–west. */
export default {
  build(b) {
    b.mat('terrazzo', '#aaa69c').box(60, 0.3, 3.6);
    for (let x = -27; x <= 27; x += 6) b.mat('metal-painted', '#5d666d').cylinder(0.11, 3.2, { x, y: 0.3, segments: 8 });
    b.mat('metal-painted', '#d9dcde').box(60, 0.25, 4.4, { y: 3.5 });
    b.mat('metal-painted', '#c4372f').box(60.2, 0.4, 0.15, { y: 3.4, z: -2.2 }).box(60.2, 0.4, 0.15, { y: 3.4, z: 2.2 });
    for (const [z, ry] of [[-2.32, 0], [2.32, Math.PI]] as const) for (const x of [-18, 6]) b.sign('MECİDİYEKÖY', 9, 0.55, { x, y: 3.32, z, ry, background: '#c4372f', color: '#ffffff', glow: 0.8 });
    if (b.detail) {
      for (let x = -24; x <= 24; x += 12) b.mat('iron-black').box(3, 0.5, 0.5, { x, y: 0.3 });
      b.balustrade([[-30, 0.3, 1.75], [30, 0.3, 1.75]], { style: 'bars' });
    }
    b.collideBox(60, 0.3, 3.6);
    b.at({ x: 33, ry: Math.PI / 2 }, (c) => footbridge(c, straightDeck(46, 3.4, { y: 6 }), { roof: 'vault', name: 'MECİDİYEKÖY METROBÜS' }));
    for (const x of [-20, 0, 20]) b.light([x, 3.2, 0], { color: '#eaf2ff', intensity: 45, range: 14, when: 'night' });
    b.anchor('queue.1', [-10, 0.3, 0], 0).anchor('queue.2', [10, 0.3, 0], 0);
  },
} satisfies LandmarkBuilder;
