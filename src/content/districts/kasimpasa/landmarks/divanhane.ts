import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * Divanhane of the Ottoman navy (Balyan family, 1869): a long orientalist palace of pale stone with horseshoe arches, a domed middle
 * pavilion and domed corner towers. Front (-Z) to the Golden Horn; two wings run back.
 */
const STONE = '#e8dfc9', TRIM = '#b5654a';

function wing(b: ModelBuilderApi, w: number, d: number, h: number): void {
  b.mat('limestone', STONE).box(w, h, d);
  b.mat('limestone', TRIM).box(w + 0.5, 0.3, d + 0.5, { y: h * 0.48 }).box(w + 0.8, 0.45, d + 0.8, { y: h - 0.2 });
  b.mat('limestone', STONE).box(w + 0.2, 0.9, d + 0.2, { y: h + 0.25 });
  b.collideBox(w, h, d);
  for (const [len, half, ry] of [[w, d / 2, 0], [w, d / 2, Math.PI], [d, w / 2, Math.PI / 2], [d, w / 2, -Math.PI / 2]] as const) {
    b.at({ x: -Math.sin(ry) * half, z: -Math.cos(ry) * half, ry }, () => {
      const n = Math.max(1, Math.round((len - 2) / 4.2)), step = (len - 2) / n;
      if (b.lod === 2) { if (ry === 0) b.mat('glass-dark').box(len - 3, 3.2, 0.1, { y: 1.8, z: -0.05 }).box(len - 3, 3.2, 0.1, { y: h * 0.56, z: -0.05 }); return; }
      for (let i = 0; i < n; i++) for (const y of [1.4, h * 0.56]) {
        const x = -len / 2 + 1 + step * (i + 0.5);
        if (b.lod === 0) b.mat('limestone', TRIM).box(2.3, 3, 0.14, { x, y: y - 0.15, z: -0.05 });
        b.mat('glass-dark').box(1.8, 2.8, 0.1, { x, y, z: -0.11 });
        // The horseshoe: a disc a little wider than the window.
        if (b.lod === 0) b.at({ x, y: y + 2.95, z: -0.02, rx: Math.PI / 2 }, () => b.mat('limestone', TRIM).cylinder(1.35, 0.14, { y: -0.07, segments: 16 }));
        b.at({ x, y: y + 2.95, z: -0.1, rx: Math.PI / 2 }, () => b.mat('glass-dark').cylinder(1.08, 0.1, { y: -0.05, segments: 16 }));
        if (b.detail) b.mat('limestone', STONE).cylinder(0.16, 3, { x: x - step / 2, y, z: -0.2, segments: 8 });
      }
    });
  }
}

export default {
  build(b) {
    b.at({ z: -12 }, () => wing(b, 74, 20, 13.5));
    for (const x of [-30, 30]) b.at({ x, z: 14 }, () => wing(b, 14, 32, 13.5));
    // Middle pavilion with the great arch and the dome.
    b.at({ z: -15 }, () => wing(b, 20, 20, 17));
    if (b.lod < 2) b.mat('limestone', TRIM).arch(9, 12, 1.2, { z: -25.4, shape: 'pointed', pier: 1.1, top: 1.2 });
    b.mat('plaster', STONE).cylinder(7, 2.6, { y: 17.9, z: -15, segments: 8 });
    b.mat('lead').dome(6.8, { y: 20.5, z: -15, segments: 20 });
    b.mat('gold').cylinder(0.12, 2, { y: 26, z: -15, segments: 6 });
    for (const x of [-36, 36]) for (const z of [-19, -5]) {
      b.mat('limestone', STONE).cylinder(3, 16, { x, z, segments: b.lod === 2 ? 5 : 8 }).collideCylinder(3, 16, { x, z });
      if (b.lod < 2) b.mat('limestone', TRIM).cylinder(3.3, 0.5, { x, y: 16, z, segments: 8 });
      b.mat('lead').dome(3, { x, y: b.lod === 2 ? 16 : 16.5, z, segments: b.lod === 2 ? 6 : 12 });
      if (b.lod < 2) b.mat('gold').cylinder(0.08, 1.2, { x, y: 19.4, z, segments: 5 });
    }
    b.anchor('door.main', [0, 0, -27], 0).anchor('photo.1', [0, 0, -55], Math.PI);
  },
} satisfies LandmarkBuilder;
