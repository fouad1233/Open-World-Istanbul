import type { LandmarkBuilder } from '@contracts';

/**
 * Müze Gazhane, the Hasanpaşa gasworks of 1892: the open iron frames of two gasholders, two brick halls with tile roofs
 * and the chimney. Sizes are estimates from memory of photographs.
 */
export default {
  build(b) {
    const holder = (cx: number, cz: number, r: number, h: number) => b.at(cx, 0, cz, (g) => {
      const n = 14, p = (i: number, y: number): [number, number, number] => [Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r];
      g.mat('brick').cylinder(r + 0.4, 1.2, { segments: 28 });
      g.mat('iron-black', '#6e3b2c');
      for (let i = 0; i < n; i++) {
        const [x, , z] = p(i, 0);
        g.box(0.42, h, 0.42, { x, z });
        for (const y of [h * 0.34, h * 0.67, h - 0.3]) {
          g.tube([p(i, y), p(i + 1, y)], 0.14);
          if (g.lod === 0) g.tube([p(i, y - h * 0.32), p(i + 1, y)], 0.06);
        }
      }
      g.collideCylinder(r + 0.4, 1.2);
    });
    holder(-13, -6, 13, 21);
    holder(15, -10, 9.5, 17);
    for (const [x, z, w, d] of [[-4, 17, 34, 11], [23, 12, 12, 22]] as const) {
      b.mat('brick').box(w, 6.4, d, { x, z });
      b.mat('roof-tile').roof('gable', w, d, 2.8, { x, y: 6.4, z, overhang: 0.4 });
      if (b.lod < 2) for (let i = 0; i < Math.floor(w / 3.4); i++) for (const s of [-1, 1]) b.mat('window').box(1.5, 3.4, 0.1, { x: x - w / 2 + 2.2 + i * 3.4, y: 1.4, z: z + s * (d / 2 + 0.03) });
      b.collideBox(w, 6.4, d, { x, z });
    }
    b.mat('brick').cylinder(1.3, 23, { x: 3, z: 6, top: 0.85, segments: 14 });
    b.mat('limestone').cylinder(1.05, 0.9, { x: 3, y: 23, z: 6, segments: 14 });
    b.collideBox(2.6, 8, 2.6, { x: 3, z: 6 });
    b.sign('MÜZE GAZHANE', 8, 1.1, { x: -4, y: 4.9, z: 22.6, ry: Math.PI, background: '#2b2622', color: '#fff' });
    b.light([-13, 3, -6], { color: '#ffb46a', intensity: 160, range: 24, when: 'night' });
  },
} satisfies LandmarkBuilder;
