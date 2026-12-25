import type { LandmarkBuilder } from '@contracts';

/**
 * The old covered market of 1927 opposite the piers, now the Haldun Taner stage (w102190100, 63 x 37 m):
 * two rows of arched openings, ochre plaster, pale stone frames, a raised gate in the middle of the long front (−Z).
 */
export default {
  build(b) {
    const w = 62, d = 35;
    b.mat('plaster', '#d6a35c').box(w, 9.2, d);
    b.mat('limestone', '#e8ddc4').box(w + 0.5, 1, d + 0.5);
    b.box(w + 0.7, 0.5, d + 0.7, { y: 9.2 }).box(w + 0.4, 0.3, d + 0.4, { y: 5 });
    b.mat('roof-tile').roof('hip', w, d, 3.6, { y: 9.7, overhang: 0.5 });
    const face = (length: number, out: number, ry: number) => b.at({ ry }, (f) => {
      const n = Math.floor(length / 4.2);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 4.2;
      if (Math.abs(x) < 6 && ry === 0) continue;
      for (const [y, h] of [[1.3, 3], [5.8, 2.7]] as const) {
        if (f.lod < 2) f.mat('limestone', '#efe6d0').box(2.5, h + 0.35, 0.15, { x, y, z: -out - 0.02 });
        f.mat('window').box(2, h, 0.08, { x, y: y + 0.1, z: -out - 0.1 });
        if (f.detail) f.mat('limestone', '#efe6d0').box(2.7, 0.2, 0.3, { x, y: y + h + 0.35, z: -out - 0.05 });
      }
    }
  });
    face(w, d / 2, 0);
    face(w, d / 2, Math.PI);
    face(d, w / 2, Math.PI / 2);
    face(d, w / 2, -Math.PI / 2);
    b.mat('plaster', '#dcae6a').box(11, 12, 1.4, { z: -d / 2 - 0.3 });
    b.mat('limestone', '#e8ddc4').box(11.6, 0.6, 2, { y: 12, z: -d / 2 - 0.3 }).box(6, 1.6, 0.8, { y: 12.6, z: -d / 2 - 0.3 });
    b.mat('wood-dark').box(3.6, 4.4, 0.1, { z: -d / 2 - 1.05 });
    b.mat('window').box(5.4, 3, 0.1, { y: 6.2, z: -d / 2 - 1.05 });
    b.sign('HALDUN TANER SAHNESİ', 9.4, 0.8, { y: 5, z: -d / 2 - 1.15, background: '#7a1f2b', color: '#fff' });
    b.collideBox(w, 12, d);
    b.light([0, 4, -d / 2 - 3], { color: '#ffd9a0', intensity: 110, range: 18, when: 'night' });
    b.anchor('door.main', [0, 0, -d / 2 - 1.4], 0).anchor('queue.1', [0, 0, -d / 2 - 3], Math.PI);
  },
} satisfies LandmarkBuilder;
