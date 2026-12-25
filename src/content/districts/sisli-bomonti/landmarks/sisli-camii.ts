import type { LandmarkBuilder } from '@contracts';
import { imperialMosque } from '@kit/ottoman/mosques/imperial.ts';

/**
 * Şişli Mosque (1949, Vasfi Egeli): the classical Ottoman plan once more at small size: one dome, three half
 * domes, one minaret with two balconies. Origin under the dome, −Z is the entrance (north-west).
 */
export default {
  build(b) {
    imperialMosque(b, {
      dome: { diameter: 11.5, height: 20, windows: 16 }, hall: { width: 21, depth: 20, wall: 7.6 },
      semiDomes: { left: 1, back: 1, right: 1 }, towers: { r: 1, rise: 0.6 }, tympanum: [5, 3], portico: { bays: 5, depth: 4.5, columnH: 4.6 },
      minarets: [{ at: 'front', side: 'right', height: 38, radius: 0.95, balconies: 2 }], platform: 0.6,
    });
    b.light([0, 5, -18], { color: '#ffd9a0', intensity: 130, range: 18, when: 'night' });
    b.anchor('photo.1', [0, 0, -34], Math.PI).anchor('sit.1', [-9, 0.45, -17], 0);
  },
} satisfies LandmarkBuilder;
