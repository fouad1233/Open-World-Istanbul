/**
 * Sahaflar Çarşısı, the courtyard of the second-hand booksellers between Beyazıt Mosque and the bazaar: two rows of small shops with
 * book stalls, the bust of İbrahim Müteferrika in the middle. Origin = middle of the yard, long side along Z, 22 x 81 m (map).
 */
import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

const BOOKS = ['#8c2b22', '#1f4f6e', '#c9a14a', '#2f5d3c', '#6d3a66', '#d8ccae'];

function stall(b: ModelBuilderApi, long: number): void {
  b.mat('wood-dark').box(1, 0.82, long);
  for (let z = -long / 2 + 0.2; z < long / 2 - 0.1; z += 0.34) for (const x of [-0.24, 0.24]) b.mat('fabric', BOOKS[Math.floor(b.random() * BOOKS.length)]!).box(0.38, 0.06 + b.random() * 0.22, 0.27, { x, y: 0.82, z });
}

export default {
  build(b) {
    b.solid(() => { for (const s of [1, -1]) b.mat('brick-byzantine').box(4.4, 4.4, 72, { x: s * 8.6 }); });
    for (const s of [1, -1]) {
      b.mat('roof-tile-old', '#95543e').at(s * 8.6, 4.4, 0, () => void b.roof('gable', 5.2, 72.6, 1.3, { overhang: 0.2 }));
      if (b.lod === 2) continue;
      for (let z = -33, i = 0; z <= 33; z += 6, i++) {
        b.mat('led-white', '#ffe2b0').box(0.05, 1.9, 4.2, { x: s * 6.38, y: 0.5, z });
        b.mat('wood-painted', ['#1d4d3a', '#7c1f1c', '#1e3a62'][i % 3]!).box(0.14, 0.55, 4.6, { x: s * 6.34, y: 2.6, z });
        if (b.detail) {
          for (let r = 0; r < 4; r++) for (let k = -1.8; k <= 1.8; k += 0.3) b.mat('fabric', BOOKS[Math.floor(b.random() * BOOKS.length)]!).box(0.06, 0.3 + b.random() * 0.1, 0.22, { x: s * 6.33, y: 0.65 + r * 0.44, z: z + k });
          b.at(s * 5.4, 0, z, () => stall(b, 3.4));
          if (i % 4 === 0) b.sign(['Sahaf Ragıp', 'Eski Kitaplar', 'Hat ve Ferman'][(i / 4) % 3]!, 4, 0.45, { x: s * 6.24, y: 2.65, z, ry: (s * Math.PI) / 2, background: '#2a160c', color: '#f0d79a' });
        }
      }
    }
    for (const s of [1, -1]) {
      b.at({ z: s * 39, ry: s > 0 ? Math.PI : 0 }, () => {
        b.solid(() => { for (const x of [1, -1]) b.mat('limestone').box(8.8, 4.6, 1.2, { x: x * 6.4 }); });
        b.mat('limestone').arch(3.4, 3.6, 1.2, { shape: 'pointed', pier: 0.4, top: 1.2 });
        b.sign('SAHAFLAR ÇARŞISI', 3.6, 0.55, { y: 3.95, z: -0.66, background: '#163d2c', color: '#f0c75a' });
      });
    }
    b.solid(() => b.mat('marble').box(1.2, 1.9, 1.2));
    b.mat('metal-painted', '#41473f').cylinder(0.34, 0.6, { y: 1.9, top: 0.22, segments: 10 }).sphere(0.24, { y: 2.45 });
    if (b.lod < 2) for (const z of [-20, 16]) {
      b.mat('wood-weathered', '#8d8272').cylinder(0.3, 5, { x: 2.6, z, segments: 8 });
      for (const [dx, y, dz, r] of [[0, 6.2, 0, 2.4], [1.2, 5.4, 1, 1.6], [-1.3, 5.6, -0.8, 1.7]] as const) b.mat('fabric', '#557a36').sphere(r, { x: 2.6 + dx, y: y - r, z: z + dz });
    }
    b.anchor('sit.1', [-1.8, 0.45, 4], Math.PI / 2).anchor('sit.2', [1.8, 0.45, -6], -Math.PI / 2).anchor('photo.1', [0, 0, -30], Math.PI);
    b.light([0, 4, -18], { color: '#ffcf8a', intensity: 60, range: 14, when: 'night' }).light([0, 4, 18], { color: '#ffcf8a', intensity: 60, range: 14, when: 'night' });
  },
} satisfies LandmarkBuilder;
