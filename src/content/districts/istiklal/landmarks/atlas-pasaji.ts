import type { LandmarkBuilder } from '@contracts';
import { passage } from '@kit/houses/index.ts';

/**
 * Atlas Pasajı of 1877, winter house of the Köçeoğlu family: shops on the ground floor, the Atlas cinema (1948) and the Museum of Cinema above and behind.
 * Origin: middle of the front building, 16 m wide; -Z looks to İstiklal, the arcade runs 27 m towards +Z.
 */
export default {
  build(b) {
    passage(b, { w: 16, d: 9, width: 4.6, length: 26, floors: 5, seed: 1877, name: 'ATLAS PASAJI', color: '#d8c6a4', trim: '#eadfc8', shops: ['SAHAF NUR', 'GÜMÜŞÇÜ ARA', 'AFİŞ', 'BONCUK', 'PLAK DOLABI', 'ESKİ KAMERA', 'ŞAPKACI', 'TAKI ATÖLYESİ', 'ÇİZGİ ROMAN', 'RETRO', 'PİPO', 'KARTPOSTAL', 'DERİCİ', 'SİNEMA KAFE'] });
    // Projecting sign of the cinema with its running bulbs.
    b.at(-6.3, 6.6, -4.5, () => {
      b.mat('metal-painted', '#8c1f24').box(0.4, 5.4, 1.3, { z: -0.9, bevel: 0.05 });
      for (const q of [1, -1]) b.at({ x: q * 0.21, z: -0.9, ry: (-q * Math.PI) / 2 }, () => {
        'ATLAS'.split('').forEach((c, i) => b.sign(c, 0.9, 0.9, { y: 4.3 - i * 1, z: -0.01, background: '#8c1f24', color: '#fff2c4', font: 'display', glow: 1 }));
      });
      if (b.detail) { b.mat('lamp'); for (let i = 0; i < 14; i++) for (const x of [0.2, -0.2]) b.sphere(0.05, { x, y: 0.2 + i * 0.38, z: -1.57, segments: 6 }); }
    });
    b.light([-6.3, 8, -7.5], { color: '#ffb070', intensity: 60, range: 10, when: 'night' });
  },
} satisfies LandmarkBuilder;
