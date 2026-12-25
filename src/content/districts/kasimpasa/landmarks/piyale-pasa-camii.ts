import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { drum, leadDome, minaret } from '@kit/ottoman/index.ts';

/**
 * Piyale Paşa Mosque (1573): six equal domes over a hall of two rows of three, two-storeyed galleries round it and one minaret that
 * rises from the middle of the north-west front (-Z).
 */
const STONE = '#d9ccae';

function gallery(b: ModelBuilderApi, len: number): void {
  const n = Math.round(len / 4.4), bay = len / n;
  for (let i = 0; i < n; i++) for (const [y, h] of [[0, 4.6], [4.9, 3.8]] as const) b.mat('limestone', '#e4dac2').arch(bay, h, 0.5, { x: -len / 2 + bay * (i + 0.5), y, shape: 'pointed', pier: 0.45, top: 0.4 });
  b.mat('marble', '#d8d2c4').box(len, 0.3, 5, { y: 4.6, z: 2.5 });
  b.mat('lead').box(len + 0.4, 0.3, 5.6, { y: 8.7, z: 2.4 });
  b.collideBox(len, 9, 0.5);
}

export default {
  build(b) {
    b.mat('limestone', STONE).box(32, 13, 22, { z: -1 });
    b.mat('limestone', '#c4b596').box(32.6, 0.4, 22.6, { y: 13, z: -1 });
    b.collideBox(32, 13, 22, { z: -1 });
    // Galleries on the sides and along the front, five metres deep.
    b.at({ x: -21, z: -1, ry: Math.PI / 2 }, () => gallery(b, 26));
    b.at({ x: 21, z: -1, ry: -Math.PI / 2 }, () => gallery(b, 26));
    b.at({ z: -17 }, () => gallery(b, 32));
    for (const x of [-10.4, 0, 10.4]) for (const z of [-6.4, 4.4]) b.at({ x, y: 13.4, z }, () => {
      if (b.lod === 2) { b.mat('lead').dome(4.8, { y: 1.5, segments: 8 }); return; }
      drum(b, { r: 4.9, h: 2.4, windows: 12, buttresses: false });
      b.at(0, 2.4, 0, () => leadDome(b, { r: 4.8, alem: 1.4 }));
    });
    // Small domes of the mihrab and the side rooms behind.
    b.mat('limestone', STONE).box(10, 10, 6, { z: 13 });
    b.at(0, 10, 13, () => leadDome(b, { r: 3.6, alem: 0.9 }));
    b.at({ z: -12.4 }, () => minaret(b, { height: 45, balconies: 1, base: 14 }));
    if (b.lod < 2) for (const [len, half, ry] of [[32, 12, 0], [22, 16, Math.PI / 2], [22, 16, -Math.PI / 2], [32, 10, Math.PI]] as const) {
      b.at({ x: -Math.sin(ry) * half, z: -Math.cos(ry) * half + (ry === 0 || ry === Math.PI ? 0 : -1), ry }, () => {
        b.mat('glass-dark');
        for (let x = -len / 2 + 2.6; x < len / 2 - 2; x += 3.6) for (const y of [2, 9.6]) b.box(1.3, 2.3, 0.12, { x, y });
      });
    }
    b.anchor('door.main', [0, 0, -19], 0).anchor('photo.1', [-14, 0, -45], Math.PI);
  },
} satisfies LandmarkBuilder;
