/**
 * Beyazıt Camii (1505): central dome with two half domes, the two guest wings that push its minarets 80 m apart, and the colonnaded
 * court. Origin = middle of the prayer hall, entrance to −Z. Dome 17 m, crown about 36 m (encyclopaedic); plan from the map footprint.
 */
import type { LandmarkBuilder } from '@contracts';
import { imperialMosque, littleDome, minaret } from '@kit/ottoman/index.ts';

export default {
  build(b) {
    imperialMosque(b, {
      dome: { diameter: 17, height: 36, windows: 20 }, hall: { width: 44, depth: 40 }, semiDomes: { front: 1, back: 1 }, aisleDomes: 4,
      towers: { r: 1.3, rise: 0.4 }, tympanum: [7, 5], court: { width: 44, depth: 41, bays: [7, 6] }, minarets: [], platform: 0.6,
    });
    for (const s of [1, -1]) {
      b.solid(() => b.mat('limestone').box(19, 8.4, 13, { x: s * 31.4, z: -14 }));
      b.mat('limestone-pale').box(19.5, 0.4, 13.5, { x: s * 31.4, y: 8.4, z: -14 }).mat('lead').box(18.6, 0.25, 12.6, { x: s * 31.4, y: 8.8, z: -14 });
      if (b.lod < 2) for (let x = -6; x <= 6; x += 6) for (const z of [-3, 3]) b.at(s * 31.4 + x, 9, -14 + z, () => littleDome(b, 2.5));
      if (b.lod === 0) for (let x = -7.5; x <= 7.5; x += 3) for (const z of [-20.53, -7.47]) for (const y of [1.3, 5]) b.mat('window').box(1.2, 2, 0.08, { x: s * 31.4 + x, y, z }).mat('marble').box(1.5, 0.18, 0.2, { x: s * 31.4 + x, y: y + 2, z });
      b.at(s * 41.6, 0, -14, () => minaret(b, { height: 51, radius: 1.3, balconies: 1, style: 'classical', base: 9 }));
    }
    b.anchor('photo.1', [0, 0, -78], Math.PI);
  },
} satisfies LandmarkBuilder;
