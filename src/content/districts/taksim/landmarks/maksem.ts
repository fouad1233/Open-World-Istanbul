import type { LandmarkBuilder } from '@contracts';
import { archWindow } from '@kit/church/index.ts';
import { alem, inscription, woodenDoor } from '@kit/ottoman/index.ts';
import { drawProp } from '@kit/props/index.ts';
import { alongOutline, bayCentres } from './parts/outline.ts';

/**
 * The house that gave the square its name (taksim = distribution): octagon of 1732 where the water from the Belgrade forest was divided, and the long
 * wall of its reservoir, today a gallery with a cascade. Origin: middle of the octagon. -Z = the square (east), +X = İstiklal (south). Plan from the map.
 */
const STONE = '#c2b596', PALE = '#ddd2ba', WALL = 6.6;
const OCTAGON = Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [Math.sin(a) * 4.75, Math.cos(a) * 4.75] as const; });

export default {
  build(b) {
    b.mat('limestone', STONE).cylinder(4.75, 7.4, { y: -0.8, segments: 8, flat: true }).collideCylinder(4.6, 7);
    alongOutline(b, OCTAGON, (c, { length, index }) => {
      if (c.lod === 2) return;
      c.mat('limestone-pale', PALE).box(length + 0.24, 0.35, 0.3, { y: 0.1, z: 0 }).box(length + 0.3, 0.3, 0.5, { y: 6.3, z: 0 }).box(0.34, 6.3, 0.2, { x: -length / 2 + 0.1, z: -0.02 }).box(0.34, 6.3, 0.2, { x: length / 2 - 0.1, z: -0.02 });
      if (index % 2 === 0) archWindow(c, { w: 1.1, h: 1.9, bars: [3, 3], trim: ['limestone-pale', PALE] }, 0, 3.4, -0.02);
      else c.at(0, 3.7, -0.02, (d) => inscription(d, 1.9, 1.1));
      if (index === 5) c.at(0, 0.1, -0.05, (d) => woodenDoor(d, 1.5, 2.6));
      if (index === 0 && c.detail) c.at(0, 5.2, 0.35, (d) => drawProp(d, 'bird-house'));
    });
    b.mat('lead').cone(5.15, 3.4, { y: 6.6, segments: 8, flat: true }).at(0, 9.9, 0, () => alem(b, 1.1));

    // The reservoir: 91 m of ashlar with flat piers and blind arches, a lawn on the roof.
    b.mat('ashlar-rough', '#b8ab8f').box(91.3, WALL + 1.6, 18, { x: -60.1, y: -1.6, z: -0.8 }).collideBox(91.3, WALL, 18, { x: -60.1, z: -0.8 });
    b.mat('grass').box(89.6, 0.1, 16.4, { x: -60.1, y: WALL, z: -0.8, skip: 'b' });
    if (b.lod < 2) for (const [z, ry] of [[-9.8, 0], [8.2, Math.PI]] as const) b.at({ x: -60.1, z, ry }, (c) => {
      c.mat('limestone', PALE).box(91.7, 0.5, 0.8, { y: WALL - 0.05, z: 0.1 }).box(91.6, 0.7, 0.35, { y: -0.3, z: 0 });
      for (const [i, x] of bayCentres(91.3, 17).entries()) {
        const cascade = !ry && i >= 5 && i <= 7;
        c.mat('limestone', STONE).box(1, WALL, 0.45, { x: x - 2.7, y: 0, z: -0.05, skip: 'bk' });
        if (cascade) continue;
        c.mat('limestone', '#a99c80').at(x, 0, -0.06, (d) => d.arch(3.3, 5, 0.3, { shape: 'segmental', pier: 0.35, top: 0.45 }));
      }
    });
    if (b.lod < 2) {
      // Cascade over three bays into the long basin.
      b.at({ x: -57.4, z: -9.9 }, (c) => {
        c.mat('basalt').box(15.4, 5.4, 0.3, { z: -0.1 }).mat('glass', '#dceff5').box(14.8, 5.2, 0.05, { y: 0.2, z: -0.34 }).box(14.8, 5.2, 0.05, { y: 0.2, z: -0.46 });
        c.mat('marble').box(15.8, 0.3, 0.8, { y: 5.4, z: -0.2, bevel: 0.05 });
        for (const [w, d, x, z] of [[19, 0.45, 0, -3.1], [0.45, 3, -9.3, -1.6], [0.45, 3, 9.3, -1.6]] as const) c.box(w, 0.55, d, { x, z, bevel: 0.05 });
        c.mat('glass-dark', '#4f8792').box(18.2, 0.36, 2.8, { z: -1.6, skip: 'b' });
        c.collideBox(19, 0.55, 3.3, { z: -1.7 });
        for (const x of [-5, 0, 5]) c.light([x, 0.8, -2], { color: '#9fd8ff', intensity: 90, range: 9, when: 'night' });
      });
      // Gallery entrance on the end towards the octagon.
      b.at({ x: -14.45, z: 1, ry: -Math.PI / 2 }, (c) => {
        c.mat('glass-lit', '#ffe2b0').box(4.6, 3.2, 0.1, { z: -0.02 }).mat('metal-painted', '#3b3f40');
        for (const x of [-2.3, -1.15, 0, 1.15, 2.3]) c.box(0.09, 3.2, 0.2, { x, z: -0.06 });
        c.box(5.4, 0.25, 1.6, { y: 3.3, z: -0.7 });
        c.sign('TAKSİM CUMHURİYET SANAT GALERİSİ', 8, 0.7, { y: 4.3, z: -0.12, background: '#3b3f40', color: '#f2ead8', glow: 0.3 });
      });
    }
    b.anchor('photo.1', [-57, 0, -20], Math.PI);
    for (let i = 0; i < 4; i++) b.anchor(`sit.${i + 1}`, [-65 + i * 5, 0.55, -13.05], 0);
  },
} satisfies LandmarkBuilder;
