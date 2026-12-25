import type { LandmarkBuilder } from '@contracts';
import { passage } from '@kit/houses/index.ts';

/**
 * Aznavur Pasajı of 1893 (Hovsep Aznavur): narrow Art Nouveau house with a passage full of silver, scarves and souvenirs.
 * Origin: middle of the front building, 12 m wide; -Z looks to İstiklal. The map has the arcade as separate small houses: here it ends after 7 m.
 */
export default {
  build(b) {
    passage(b, { w: 12, d: 8, width: 3.8, length: 7, floors: 5, seed: 1893, name: 'AZNAVUR PASAJI', color: '#c9b7a0', trim: '#e6dac6', shops: ['GÜMÜŞ DÜNYASI', 'ŞAL & EŞARP', 'NAZAR EVİ', 'BAKIRCI', 'TESPİHÇİ', 'AHŞAP OYUNCAK', 'MAGNET', 'KİLİMCİ'] });
  },
} satisfies LandmarkBuilder;
