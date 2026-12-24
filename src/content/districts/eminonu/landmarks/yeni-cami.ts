import type { LandmarkBuilder } from '@contracts';
import { IMPERIAL_MOSQUES, imperialMosque } from '@kit/ottoman/index.ts';

/**
 * New Mosque, Yeni Cami (Davut Ağa and Dalgıç Ahmed Ağa 1597, finished by Mustafa Ağa 1665): pyramid of 66 domes, court of 24 domes, two minarets of 52 m.
 * Origin: middle of the prayer hall at street level; −Z = court and its stairs (north-west). Plan of hall and court from the outline of the map, heights from
 * the encyclopaedias (dome 17.5 m wide, 36 m high). The terrace is taller than the preset: the street towards the bridge lies 3.5 m below the court.
 */
export default {
  build(b) {
    const spec = IMPERIAL_MOSQUES.yeniCami;
    imperialMosque(b, { ...spec, hall: { width: 42, depth: 42 }, court: { ...spec.court, width: 40.4, depth: 36, portalH: 12 }, platform: 3.6 });
    // The stairs of the square: people sit here all day, pigeons walk between them.
    const steps = 23, tread = 0.32, foot = -61 - steps * tread;
    if (b.lod < 2) for (const s of [1, -1]) b.at({ x: s * 13.6, z: foot }, () => void b.mat('marble-grey').solid(() => b.stairs(15.2, 3.6 / steps, tread, steps)));
    for (let i = 0; i < 8; i++) b.anchor(`sit.${i + 1}`, [(i % 2 ? 1 : -1) * (8 + i * 1.5), 1.57, foot + tread * 9.5], 0);
    b.anchor('photo.1', [-12, 0, -92], Math.PI).anchor('photo.2', [44, 0, -70], Math.PI * 0.8);
  },
} satisfies LandmarkBuilder;
