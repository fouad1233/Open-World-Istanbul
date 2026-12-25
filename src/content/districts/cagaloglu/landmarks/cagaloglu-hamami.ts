/** Cağaloğlu Hamamı (1741): the double bath, two wings of domes studded with glass, and the modest door on the street. */
import type { LandmarkBuilder } from '@contracts';
import { hammam } from '@kit/ottoman/index.ts';

export default {
  build(b) {
    for (const s of [1, -1]) b.at(s * 10.2, 0, 1.5, () => hammam(b, { width: 19.6 }));
    if (b.lod === 2) b.mat('brick-byzantine').box(1.4, 24.2, 1.4, { z: 20 });
    b.solid(() => { for (const s of [1, -1]) b.mat('limestone').box(17, 5.4, 2, { x: s * 11.6, z: -22.4 }); });
    b.mat('limestone').arch(2.8, 3.4, 2, { z: -22.4, shape: 'pointed', pier: 1.6, top: 2 });
    b.mat('marble').box(6.6, 0.35, 2.4, { y: 5.4, z: -22.4 });
    b.sign('CAĞALOĞLU HAMAMI  1741', 5.6, 0.8, { y: 4.15, z: -23.5, background: '#5a1f16', color: '#f4d58a' });
    if (b.lod === 0) for (const s of [1, -1]) {
      for (let x = 5; x <= 18; x += 3.2) b.mat('window').box(1.2, 1.8, 0.08, { x: s * x, y: 1.6, z: -23.43 });
      b.mat('lamp').box(0.3, 0.45, 0.3, { x: s * 2.4, y: 2.7, z: -23.7 });
    }
    b.light([0, 3.4, -24.5], { color: '#ffc57a', intensity: 60, range: 12, when: 'night' });
    b.anchor('door.main', [0, 0, -24.5]).anchor('queue.1', [2.5, 0, -24.5], 0);
  },
} satisfies LandmarkBuilder;
