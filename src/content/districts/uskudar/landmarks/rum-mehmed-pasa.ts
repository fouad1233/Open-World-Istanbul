import type { LandmarkBuilder } from '@contracts';
import { imperialMosque } from '@kit/ottoman/index.ts';

/**
 * Rum Mehmed Paşa Camii, 1471, on the rise above Şemsi Paşa. Early Ottoman with a Byzantine habit: courses of brick,
 * a tall drum, one semi-dome towards Mecca only, one minaret. Origin in the middle of the footprint, −Z = 322°.
 */
export default {
  build(b) {
    b.mat('limestone').box(24, 4, 24, { y: -4 });
    b.at(0, 0, 3, () => imperialMosque(b, {
      dome: { diameter: 11, height: 22, windows: 16 }, hall: { width: 19, depth: 17, wall: 10 }, semiDomes: { back: 1 }, tympanum: [3, 2],
      portico: { bays: 5, depth: 4.4, columnH: 4 }, stone: 'brick-byzantine',
      minarets: [{ at: 'front', side: 'right', height: 31, radius: 1, balconies: 1, style: 'classical' }],
      platform: 0.8,
    }));
  },
} satisfies LandmarkBuilder;
