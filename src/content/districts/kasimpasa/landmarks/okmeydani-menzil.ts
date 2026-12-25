import type { LandmarkBuilder } from '@contracts';

/** A range stone of the Ottoman archers: a marble shaft with its inscription and turban, inside a low railing, a straw target beside it. */
export default {
  build(b) {
    b.mat('limestone').box(2.2, 0.5, 2.2, { bevel: 0.05 });
    b.mat('marble', '#e9e5da').cylinder(0.42, 3.4, { y: 0.5, top: 0.34, segments: 14 }).collideCylinder(0.6, 4);
    b.sphere(0.55, { y: 3.82, segments: 12 });
    b.cylinder(0.14, 0.4, { y: 4.85, segments: 8 });
    if (b.lod === 2) return;
    b.mat('paint', '#2f4a3a').box(0.6, 1.4, 0.08, { y: 1.7, z: -0.38 });
    b.mat('iron-black');
    for (const [len, ry] of [[7, 0], [7, Math.PI], [7, Math.PI / 2], [7, -Math.PI / 2]] as const) b.at({ x: -Math.sin(ry) * 3.5, z: -Math.cos(ry) * 3.5, ry }, () => {
      b.box(len, 0.06, 0.06, { y: 0.9 });
      for (let x = -len / 2; x <= len / 2; x += 0.5) b.box(0.05, 0.95, 0.05, { x });
    });
    b.mat('wood-weathered').box(0.12, 1.4, 0.12, { x: 7 }).box(0.12, 1.4, 0.12, { x: 8.4 });
    b.at({ x: 7.7, y: 1.5, rx: Math.PI / 2 }, () => b.mat('paint', '#d7b25a').cylinder(0.85, 0.3, { y: -0.15, segments: 20 }).mat('paint', '#b23b33').cylinder(0.3, 0.34, { y: -0.17, segments: 14 }));
    b.anchor('photo.1', [0, 0, -9], Math.PI);
  },
} satisfies LandmarkBuilder;
