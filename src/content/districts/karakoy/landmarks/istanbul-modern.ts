import type { LandmarkBuilder } from '@contracts';

/**
 * İstanbul Modern, new house on the Galataport quay (Renzo Piano, 2023): glass ground floor on round columns, two floors in
 * faceted aluminium that glitters like fish scales, a shallow pool on the roof. Origin in the middle, −Z looks to the Bosphorus.
 */
const W = 106;
const D = 40;
const BASE = 5;
const TOP = 15;
const SCALE = ['#c9ced2', '#aab2b9', '#dde0e2', '#98a1a9'];

export default {
  build(b) {
    if (b.lod === 2) {
      b.mat('glass-dark').box(W - 6, BASE, D - 6);
      b.mat('metal-painted', '#b9c0c6').box(W, TOP - BASE, D, { y: BASE });
      b.box(30, 3.4, 16, { x: 22, y: TOP, z: 8 });
      return;
    }
    b.mat('glass-dark').box(W - 8, BASE, D - 8);
    for (let x = -W / 2 + 3; x <= W / 2 - 3; x += 10) for (const s of [-1, 1]) b.mat('concrete', '#d5d3ce').cylinder(0.42, BASE, { x, z: s * (D / 2 - 1.6), segments: 10 });
    for (let x = -W / 2 + 4; x < W / 2 - 4; x += 3) for (const s of [-1, 1]) b.mat('iron-black').box(0.1, BASE, 0.1, { x, z: s * (D / 2 - 3.9) });
    b.mat('concrete', '#c4c2bd').box(W, 0.6, D, { y: BASE });
    b.mat('glass-dark').box(W - 0.6, TOP - BASE - 1, D - 0.6, { y: BASE + 0.6 });
    // Skin of upright panels; every third one stands a little further out so the light breaks. A window slot is left in places.
    const faces = [
      { length: W, x: 0, z: -D / 2, ry: 0 }, { length: W, x: 0, z: D / 2, ry: Math.PI },
      { length: D, x: W / 2, z: 0, ry: -Math.PI / 2 }, { length: D, x: -W / 2, z: 0, ry: Math.PI / 2 },
    ];
    const pitch = b.detail ? 1.25 : 5;
    for (const face of faces) b.at({ x: face.x, z: face.z, ry: face.ry }, () => {
      const n = Math.floor(face.length / pitch);
      for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) {
        const x = -face.length / 2 + (i + 0.5) * (face.length / n);
        const slot = row === 0 && Math.floor((i * pitch) / 9) % 3 === 1;
        b.mat('metal-painted', SCALE[(i + row * 2) % SCALE.length]).box(face.length / n - 0.1, slot ? 1.3 : 4.5, 0.18 + (i % 3) * 0.14, { x, y: BASE + 0.6 + row * 4.6, z: -0.1 });
      }
    });
    b.mat('concrete', '#d5d3ce').box(W + 0.6, 0.5, D + 0.6, { y: TOP - 0.2 });
    // Roof terrace: reflecting pool toward the sea, a glass pavilion behind, a thin rail all round.
    b.mat('glass', '#5d93a8').box(W * 0.55, 0.12, D * 0.4, { x: -W * 0.16, y: TOP + 0.3, z: -D * 0.22 });
    b.mat('glass-dark').box(26, 2.8, 12, { x: 22, y: TOP + 0.3, z: 8 });
    b.mat('metal-painted', '#eeeeea').box(30, 0.3, 16, { x: 22, y: TOP + 3.1, z: 8 });
    for (const s of [-1, 1]) {
      b.mat('metal-painted').box(W, 0.07, 0.07, { y: TOP + 1.4, z: s * D / 2 });
      b.box(0.07, 0.07, D, { x: s * W / 2, y: TOP + 1.4 });
      for (let x = -W / 2; x <= W / 2; x += 2.65) b.box(0.05, 1.15, 0.05, { x, y: TOP + 0.3, z: s * D / 2 });
    }
    b.mat('iron-black').box(14, 1.1, 0.1, { x: -30, y: 3.7, z: -D / 2 + 3.9 });
    b.mat('tile-white').sign('İSTANBUL MODERN', 13, 0.8, { x: -30, y: 4.25, z: -D / 2 + 3.8 });
    b.collideBox(W - 8, TOP, D - 8);
    for (let x = -40; x <= 40; x += 16) b.light([x, BASE - 0.4, -D / 2 + 2], { color: '#fff1d0', intensity: 60, range: 11, when: 'night' });
    b.anchor('photo.1', [0, 0, -D / 2 - 16], Math.PI).anchor('lean.1', [-20, 0, -D / 2 + 1], 0);
  },
} satisfies LandmarkBuilder;
