import type { LandmarkBuilder } from '@contracts';

/**
 * Şişli Atatürk Museum: the pink three-storey house where Mustafa Kemal lived in 1918–19.
 * Origin in the middle of the plot (8 x 16 m), −Z is the front on Halaskargazi Caddesi.
 */
const W = 8, D = 15.4;

export default {
  build(b) {
    b.mat('limestone').box(W + 0.2, 1.4, D + 0.2);
    b.mat('plaster', '#d98e80').box(W, 9, D, { y: 1.4 });
    b.collideBox(W, 10.4, D);
    for (const y of [1.4, 4.4, 7.4, 10.2]) b.mat('plaster', '#f4ede0').box(W + 0.3, 0.22, D + 0.3, { y });
    b.at(0, 10.4, 0, () => b.mat('roof-tile-marseille').roof('hip', W, D, 2.2, { overhang: 0.5 }));
    const face = (z: number, ry: number, bays: number, span: number): void => {
      b.at({ x: 0, z, ry }, () => {
        for (let f = 0; f < 3; f++) for (let i = 0; i < bays; i++) {
          const x = -span / 2 + ((i + 0.5) * span) / bays;
          if (f === 0 && i === 1 && bays === 3) continue;
          b.window(1.1, 1.9, { x, y: 2.2 + f * 3, z: -0.02 });
          if (b.detail) b.mat('plaster', '#f4ede0').box(1.5, 0.18, 0.2, { x, y: 4.15 + f * 3, z: -0.08 });
        }
      });
    };
    face(-D / 2, 0, 3, W);
    face(D / 2, Math.PI, 3, W);
    for (const s of [-1, 1]) b.at({ x: (s * W) / 2, ry: (-s * Math.PI) / 2 }, () => {
      for (let f = 0; f < 3; f++) for (let i = 0; i < 5; i++) b.window(1.05, 1.8, { x: -6 + i * 3, y: 2.25 + f * 3, z: -0.02 });
    });
    b.door(1.4, 2.8, { y: 0.5, z: -D / 2 - 0.12, style: 'carved' });
    b.mat('limestone').box(2.6, 0.25, 1.3, { z: -D / 2 - 0.7 }).box(2.2, 0.25, 0.7, { y: 0.25, z: -D / 2 - 0.45 });
    b.mat('limestone-pale').box(3.4, 0.2, 1.1, { y: 4.4, z: -D / 2 - 0.55 });
    b.balustrade([[-1.7, -D / 2], [-1.7, -D / 2 - 1.05], [1.7, -D / 2 - 1.05], [1.7, -D / 2]].map(([x, z]) => [x!, 4.6, z!] as [number, number, number]), { style: 'bars' });
    b.mat('paint', '#d3161c').box(1.6, 1.05, 0.05, { y: 5.7, z: -D / 2 - 1.1 });
    b.mat('paint', '#ffffff').torus(0.22, 0.05, { x: -0.2, y: 6.2, z: -D / 2 - 1.14 });
    b.sign('ATATÜRK MÜZESİ', 3.4, 0.45, { y: 3.55, z: -D / 2 - 0.08, background: '#6e1f1a', color: '#f4e6c0' });
    b.light([0, 3.5, -D / 2 - 1.5], { color: '#ffd9a0', intensity: 60, range: 10, when: 'night' });
    b.anchor('door.main', [0, 0, -D / 2 - 1.6]).anchor('photo.1', [0, 0, -D / 2 - 14], Math.PI);
  },
} satisfies LandmarkBuilder;
