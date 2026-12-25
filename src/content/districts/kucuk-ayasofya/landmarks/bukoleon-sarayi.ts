import type { LandmarkBuilder } from '@contracts';

/**
 * The sea front of the Bucoleon Palace as it stands on the walls: brick on a stone plinth, three marble window frames of the balcony
 * storey with its corbels, arched openings below, a ragged top with shrubs. Origin: middle of the wall; the sea side is −Z.
 */
const BAY = 4, N = 12, W = BAY * N, T = 2.4;

export default {
  build(b) {
    b.mat('limestone', '#b3a58c').box(W, 3.2, T + 0.8).collideBox(W, 3.2, T + 0.8);
    for (let i = 0; i < N; i++) {
      const x = -W / 2 + BAY * (i + 0.5), h = 7 + b.random() * 4.5, frame = i >= 4 && i <= 6;
      b.mat('brick', '#a8634a').box(BAY, frame ? 9.5 : h, T, { x, y: 3.2 }).collideBox(BAY, frame ? 9.5 : h, T, { x, y: 3.2 });
      if (b.lod < 2) {
        for (const y of [4.6, 6.2, 8]) b.mat('limestone', '#c4b79e').box(BAY + 0.02, 0.35, T + 0.06, { x, y });
        b.mat('plaster', '#2b221d').box(1.7, 2, 0.1, { x, y: 3.4, z: -T / 2 });
        b.at({ x, y: 5.4, z: -T / 2 + 0.05, rx: -Math.PI / 2 }, () => b.cylinder(0.85, 0.1, { segments: 14 }));
      }
      if (frame) {
        for (const s of [-1, 1]) b.mat('marble').box(0.42, 3.6, 0.5, { x: x + s * 1.15, y: 8.4, z: -T / 2 - 0.1 });
        b.mat('marble').box(3, 0.55, 0.6, { x, y: 12, z: -T / 2 - 0.1 });
        b.mat('plaster', '#2b221d').box(1.9, 3.6, 0.1, { x, y: 8.4, z: -T / 2 });
        for (const s of [-1, 0, 1]) b.mat('marble').box(0.4, 0.45, 1.3, { x: x + s * 1.3, y: 7.9, z: -T / 2 - 0.6 });
      } else if (b.detail) {
        for (let k = 0; k < 3; k++) b.mat('brick', '#96563f').box(0.7 + b.random(), 0.4 + b.random() * 0.8, T * 0.8, { x: x - 1.2 + k * 1.2, y: 3.2 + h });
        if (b.random() < 0.6) b.mat('plaster', '#55703a').sphere(0.45 + b.random() * 0.4, { x: x + b.random() - 0.5, y: 3.6 + h, z: 0 });
      }
    }
    for (const x of [-14, -2, 10, 20]) b.light([x, 0.4, -5], { color: '#ffb46a', intensity: 180, range: 12, when: 'night', direction: [0, 0.9, 0.4], angle: 0.9 });
    b.anchor('sit.1', [-10, 0.5, -4], 0).anchor('photo.1', [0, 0, -18], Math.PI);
  },
} satisfies LandmarkBuilder;
