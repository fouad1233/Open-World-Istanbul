import type { LandmarkBuilder } from '@contracts';

/** An entrance of Şişhane metro station: stairs between parapets under a curved glass roof, the M sign beside them. */
export default {
  build(b) {
    b.mat('granite').box(0.3, 1, 6, { x: -1.9 }).box(0.3, 1, 6, { x: 1.9 }).box(4.1, 1, 0.3, { z: 3 });
    b.collideBox(0.3, 1, 6, { x: -1.9 }).collideBox(0.3, 1, 6, { x: 1.9 }).collideBox(4.1, 1, 0.3, { z: 3 });
    b.mat('concrete-dark', '#2a2927').box(3.5, 0.04, 5.7);
    b.mat('steel');
    for (const x of [-1.9, 1.9]) for (const z of [-2.6, 0, 2.6]) b.box(0.12, 2, 0.12, { x, y: 1, z });
    b.mat('glass', '#a9c6cf').box(4.4, 0.08, 6.4, { y: 3 });
    b.mat('steel').box(4.5, 0.14, 0.18, { y: 2.9, z: -3.2 });
    b.box(0.14, 4.25, 0.14, { x: 2.5, z: -3.2 });
    b.at({ x: 2.5, y: 3.8, z: -3.3, ry: Math.PI }, () => b.sign('M', 0.9, 0.9, { color: '#ffffff', background: '#c0272d', glow: 0.8 }));
    if (b.lod === 0) b.at({ y: 2.55, z: -3.32, ry: Math.PI }, () => b.sign('ŞİŞHANE', 3, 0.45, { color: '#ffffff', background: '#2b3137', glow: 0.5 }));
  },
} satisfies LandmarkBuilder;
