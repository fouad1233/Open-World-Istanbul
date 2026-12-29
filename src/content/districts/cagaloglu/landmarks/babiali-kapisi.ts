/** The gate of the Sublime Porte (1844) on Alemdar Caddesi: a marble rococo gate under its famous broad, waving eaves. Front −Z. */
import type { LandmarkBuilder } from '@contracts';

export default {
  build(b) {
    b.solid(() => { for (const s of [1, -1]) b.mat('marble').box(5.1, 7.4, 2.6, { x: s * 5.55 }); });
    b.mat('marble').arch(5.4, 5.6, 2.6, { shape: 'round', pier: 0.3, top: 1.8 });
    b.mat('wood-painted', '#2f4436').box(0.5, 4.2, 0.16, { x: -2.45, z: 0.9 }).box(0.5, 4.2, 0.16, { x: 2.45, z: 0.9 });
    b.sign('باب عالی', 3.8, 0.8, { y: 6.25, z: -1.36, background: '#14523a', color: '#f2cd62' });
    for (const s of [1, -1]) for (const x of [3.4, 7.6]) b.mat('marble', '#e9e4da').cylinder(0.28, 5.6, { x: s * x, z: -1.5, segments: 10 }).box(0.75, 0.35, 0.75, { x: s * x, y: 5.6, z: -1.5 });
    if (b.lod < 2) for (const s of [1, -1]) {
      b.mat('window').box(1.7, 2.6, 0.1, { x: s * 5.35, y: 1.6, z: -1.34 });
      b.mat('metal-plate', '#d9a826').box(2.1, 0.16, 0.14, { x: s * 5.35, y: 4.3, z: -1.36 }).sphere(0.3, { x: s * 5.35, y: 4.8, z: -1.36, segments: 8 });
    }
    // the eaves: a wide canopy whose edge waves, highest over the passage
    const n = b.lod === 2 ? 5 : 17, w = 19;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (w / n), lift = Math.cos((x / w) * Math.PI * 3) * 0.45 + (Math.abs(x) < 3.2 ? 0.55 : 0);
      b.mat('lead').box(w / n + 0.05, 0.4, 5.8 + lift * 1.2, { x, y: 8 + lift, z: -0.7 });
      b.mat('wood-painted', '#d8cfae').box(w / n + 0.02, 0.6, 2.9, { x, y: 7.4 + Math.max(0, lift), z: -0.2 });
    }
    b.mat('lead').roof('hip', 15, 4.6, 2.2, { y: 8.9 });
    b.mat('metal-plate', '#d9a826').sphere(0.4, { y: 11, segments: 8 });
    b.anchor('photo.1', [0, 0, -13], Math.PI);
  },
} satisfies LandmarkBuilder;
