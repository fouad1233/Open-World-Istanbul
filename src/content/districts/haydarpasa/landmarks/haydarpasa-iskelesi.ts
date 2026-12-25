import type { LandmarkBuilder } from '@contracts';

/** The little Haydarpaşa ferry house (Vedat Tek, 1915–17): pale stone, pointed arches, turquoise tiles and deep eaves.
 *  Origin: middle of the house; −Z faces the water. */
export default {
  build(b) {
    b.mat('limestone-pale', '#e3d8bd').box(13, 6.2, 9);
    b.collideBox(13, 6.2, 9);
    b.mat('wood-dark').box(15.6, 0.3, 11.6, { y: 6.2 });
    b.mat('roof-tile').roof('hip', 15.4, 11.4, 2.4, { y: 6.5 });
    if (b.lod === 2) return;
    b.mat('iznik').box(13.1, 0.9, 9.1, { y: 4.8 });
    for (const z of [-4.55, 4.55]) for (let i = -2; i <= 2; i++) {
      b.mat('glass-dark').box(1.4, 2.6, 0.08, { x: i * 2.45, y: 0.3, z });
      b.at({ x: i * 2.45, y: 2.9, z: z + 0.04, rx: -Math.PI / 2 }, (c) => c.mat('glass-lit').cylinder(0.7, 0.08, { segments: c.detail ? 12 : 6 }));
      if (b.detail) b.at({ x: i * 2.45, y: 2.9, z, rx: Math.PI / 2 }, (c) => c.mat('iznik').torus(0.82, 0.12, { segments: 14 }));
    }
    // Quay deck with bollards in front.
    b.mat('wood-deck').box(17, 0.35, 5, { y: -0.3, z: -7 });
    if (b.detail) {
      b.mat('iron-black');
      for (let i = -4; i <= 4; i += 2) b.cylinder(0.16, 0.5, { x: i * 2, y: 0.05, z: -9.2, segments: 8 });
      b.mat('wood-dark').sign('HAYDARPAŞA İSKELESİ', 7, 0.6, { y: 5.5, z: -4.65 });
    }
  },
} satisfies LandmarkBuilder;
