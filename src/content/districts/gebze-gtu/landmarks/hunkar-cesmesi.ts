import type { LandmarkBuilder } from '@contracts';
import type { Skin } from './parts/front.ts';

/**
 * Hünkâr (Fatih) fountain, 1659: a free-standing block of cut stone with a deep pointed niche of red and white stones, a trough with two seats,
 * a prayer niche for travellers on its back, turned towards Mecca. Origin: middle of the block; -Z looks south-west like the front.
 * All measures from the survey drawings in "Gebze Çeşmeleri": 2.94 m wide, 4.02 m high, 1.46 m deep, niche 1.72 m, prayer niche 1.05 x 3.14 m.
 */
const STONE: Skin = ['ashlar-rough', '#c9c0ab'], SMOOTH: Skin = ['limestone', '#d3cab5'], RED: Skin = ['limestone-smooth', '#a2503c'], WHITE: Skin = ['marble', '#e9e5da'];
const [W, D, H, IN] = [2.94, 1.46, 4.02, 0.48];

export default {
  build(b) {
    const front = -D / 2;
    b.mat(...STONE).box(W, H - 0.3, D - IN, { z: IN / 2 });
    b.at(0, 0.5, front + IN / 2, () => b.arch(1.72, 2.35, IN, { shape: 'pointed', pier: (W - 1.72) / 2, top: H - 0.3 - 0.5 - 2.35 }));
    b.collideBox(W, H, D);
    // Two mouldings round the front, cornice, slab.
    b.mat(...SMOOTH);
    for (const [o, t] of [[0.12, 0.09], [0.32, 0.06]] as const) if (b.lod < 2) {
      const [x, y] = [W / 2 - o, H - 0.42 - o];
      b.box(t, y - 0.55, 0.07, { x: -x, y: 0.55, z: front - 0.03 }).box(t, y - 0.55, 0.07, { x, y: 0.55, z: front - 0.03 }).box(x * 2 + t, t, 0.07, { y: y - t, z: front - 0.03 });
    }
    b.box(W + 0.1, 0.1, D + 0.1, { y: H - 0.32 }).box(W + 0.22, 0.12, D + 0.22, { y: H - 0.22 }).box(W + 0.02, 0.1, D + 0.02, { y: H - 0.1 });
    // Trough and seats.
    b.mat(...SMOOTH);
    for (const s of [-1, 1]) b.box((W - 1.71) / 2, 0.52, IN + 0.2, { x: (s * (W + 1.71)) / 4, z: front + (IN - 0.2) / 2 });
    b.mat(...WHITE).box(1.71, 0.47, 0.1, { z: front - 0.33 }).box(1.71, 0.12, 0.8, { z: front + 0.05 });
    b.mat('window', '#3c4b4c').box(1.6, 0.02, 0.7, { y: 0.36, z: front + 0.05 });
    if (b.lod === 2) return;
    voussoirs(b, front);
    // Mirror stone with the tap and the cup niche; the place of the lost inscription above it.
    const back = front + IN;
    b.mat(...WHITE).box(0.45, 0.91, 0.06, { y: 0.95, z: back - 0.03 });
    b.mat(...SMOOTH).box(0.52, 0.32, 0.03, { y: 2.12, z: back - 0.015 });
    b.mat('concrete-dark').box(0.44, 0.25, 0.01, { y: 2.155, z: back - 0.035 });
    if (b.detail) {
      b.mat('concrete-dark').box(0.14, 0.24, 0.02, { y: 1.42, z: back - 0.065 }).cone(0.07, 0.09, { y: 1.66, z: back - 0.065, segments: 4 });
      b.mat('brass').tube([[0, 1.18, back - 0.05], [0, 1.18, back - 0.17], [0, 1.1, back - 0.2]], 0.018, { segments: 8, elbow: 0.03 });
    }
    // Prayer niche on the back, reached by two steps.
    b.at({ x: -0.55, z: D / 2 - 0.1, ry: Math.PI - 0.3 }, () => {
      b.mat(...WHITE).box(1.05, 3.14, 0.4, { z: 0.1 });
      b.mat('limestone', '#a79f8d').at(0, 0.15, -0.105, () => b.arch(0.56, 2.2, 0.02, { shape: 'pointed', pier: 0.12, top: 0.35 }));
      if (b.detail) for (const s of [-1, 1]) b.at({ x: s * 0.36, y: 2.62, z: -0.11, rx: Math.PI / 2 }, () => b.cylinder(0.08, 0.02, { segments: 14, y: -0.01 }));
    });
    b.solid(() => b.mat(...SMOOTH).box(4.6, 0.3, 3.4, { z: D / 2 + 1.75 }).box(1.4, 0.15, 0.4, { x: -2.9, z: D / 2 + 1 }));
    b.anchor('photo.1', [0, 0, front - 5], Math.PI);
  },
} satisfies LandmarkBuilder;

/** Ring of fifteen stones round the niche, red and white in turn. */
function voussoirs(b: Parameters<LandmarkBuilder['build']>[0], front: number): void {
  const half = 0.99, off = 0.32, r = half + off, n = 15, top = Math.acos(off / r);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, left = t < 0.5, a = (left ? t : 1 - t) * 2 * top, x = (left ? 1 : -1) * (r * Math.cos(a) - off), y = 1.72 + r * Math.sin(a);
    b.mat(...(i % 2 ? RED : WHITE));
    b.at({ x, y, z: front - 0.03, rz: (left ? 1 : -1) * a + (left ? 0 : Math.PI) }, () => b.box(0.27, (2 * top * r) / n - 0.012, 0.08, { y: -(top * r) / n }));
  }
}
