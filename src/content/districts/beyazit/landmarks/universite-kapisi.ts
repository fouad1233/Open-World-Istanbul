/**
 * The monumental gate of İstanbul University on Beyazıt Square (1866, then the Ministry of War): a tall central arch, two side arches,
 * the green inscription panel with gilt lettering, and the two gatehouse pavilions 46 m to each side. Front −Z looks south.
 */
import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

function pavilion(b: ModelBuilderApi): void {
  b.solid(() => b.mat('plaster', '#e7d8b8').box(19, 10, 18));
  b.mat('limestone-pale').box(19.6, 0.5, 18.6, { y: 4.8 }).box(20.4, 0.6, 19.4, { y: 10 });
  b.mat('lead').roof('hip', 21.6, 20.6, 3.4, { y: 10.6 });
  b.mat('plaster', '#e7d8b8').cylinder(3, 2.4, { y: 12.6, segments: 8 });
  b.mat('lead').cone(3.8, 3.2, { y: 15, segments: 8 });
  if (b.lod === 2) return;
  for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => {
    const z = k % 2 ? -9.54 : -9.04;
    for (let x = -6; x <= 6; x += 3) for (const [y, h] of [[1, 2.8], [6, 2.9]] as const) {
      b.mat('window').box(1.3, h, 0.08, { x, y, z });
      if (b.detail) b.mat('marble').box(1.7, 0.22, 0.24, { x, y: y + h, z }).cylinder(0.65, 0.16, { x, y: y + h - 0.45, z, segments: 10 }).box(1.6, 0.16, 0.24, { x, y: y - 0.16, z });
    }
  });
}

export default {
  build(b) {
    // central block with the great arch
    b.solid(() => { for (const s of [1, -1]) b.mat('limestone-pale').box(3.4, 12, 9, { x: s * 5.9 }); });
    b.mat('limestone-pale').arch(8.4, 12, 9, { shape: 'pointed', pier: 0.3, top: 5 });
    b.mat('marble').box(16.4, 0.6, 10, { y: 17 });
    b.mat('limestone-pale').box(9, 3.4, 6, { y: 17.6 }).box(10, 0.45, 7, { y: 21 });
    for (let x = -4.4; x <= 4.4; x += 1.1) b.mat('marble').cone(0.42, 1.2, { x, y: 21.45, z: -3.2, segments: 6 });
    b.sign('دائرۀ امور عسکریه', 8, 1.7, { y: 18.4, z: -3.06, background: '#14523a', color: '#f2cd62', glow: 0.3 });
    b.sign('İSTANBUL ÜNİVERSİTESİ', 9.6, 1.1, { y: 14.6, z: -4.55, background: '#14523a', color: '#f2cd62' });
    b.sign('1453', 2.6, 0.8, { y: 16, z: -4.55, background: '#e9dfc6', color: '#8a6a1f' });
    for (const s of [1, -1]) {
      // slim turrets at the corners of the block
      for (const z of [-4.5, 4.5]) {
        b.mat('limestone').cylinder(0.75, 19.5, { x: s * 7.9, z, segments: 8 });
        b.mat('lead').cone(1, 2.6, { x: s * 7.9, y: 19.5, z, segments: 8 });
        b.mat('metal-plate', '#d9a826').sphere(0.25, { x: s * 7.9, y: 21.9, z, segments: 6 });
      }
      // side passages
      b.solid(() => b.mat('limestone-pale').box(1.6, 9.5, 7, { x: s * 15 }));
      b.at(s * 11.4, 0, 0, () => void b.mat('limestone-pale').arch(4.6, 6.4, 7, { shape: 'pointed', pier: 0.6, top: 3.1 }));
      b.mat('marble').box(7.8, 0.45, 7.8, { x: s * 11.9, y: 9.5 });
      if (b.lod < 2) b.sign('٭', 1.6, 1.2, { x: s * 11.4, y: 7.4, z: -3.55, background: '#14523a', color: '#f2cd62' });
      // railing to the pavilion
      if (b.lod < 2) for (let x = 16.4; x < 37; x += b.lod ? 2 : 0.55) b.mat('iron-black').box(0.09, 3, 0.09, { x: s * x });
      b.mat('iron-black').box(21, 0.14, 0.14, { x: s * 26.4, y: 2.6 });
      b.collideBox(21, 3, 0.3, { x: s * 26.4 });
      b.at(s * 46.6, 0, s > 0 ? -2 : 2, () => pavilion(b));
    }
    b.anchor('photo.1', [0, 0, -34], Math.PI);
  },
} satisfies LandmarkBuilder;
