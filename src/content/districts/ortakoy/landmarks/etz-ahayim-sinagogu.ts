import type { LandmarkBuilder, Vec2 } from '@contracts';
import { precinctWall, starOfDavid, synagogue } from '@kit/church/index.ts';
import { drawProp } from '@kit/props/index.ts';

/**
 * Etz Ahayim Synagogue: a quiet garden behind a wall on the shore road; the hall was rebuilt after the fire of 1941. -Z looks north to the road.
 * The wall follows the plot of the map, hall and annexe are a free composition from descriptions.
 */
const PLOT: readonly Vec2[] = [[-23.7, -9.9], [-17.4, -12.1], [22.4, -12.1], [20.2, -5.8], [9.1, 8.2], [-1.4, 16.2], [-9.1, 11.1]];
const STONE = ['limestone', '#cdbf9f'] as const;

export default {
  build(b) {
    PLOT.forEach(([x, z], i) => {
      const [x1, z1] = PLOT[(i + 1) % PLOT.length]!, l = Math.hypot(x1 - x, z1 - z), gate = i === 1, ry = Math.atan2(-(z1 - z), x1 - x);
      b.at({ x: (x + x1) / 2, z: (z + z1) / 2, ry }, () => {
        b.collideBox(l, 2.6, 0.5, { y: -2.6, z: 0.25 });
        b.mat(STONE[0], STONE[1]).box(l, 2.6, 0.5, { y: -2.6, z: 0.25, skip: 'b' });
        precinctWall(b, { length: l, h: 3.3, gate: gate ? 2.6 : 0, gateX: gate ? -2 : 0, surface: STONE, open: false });
        if (gate && b.detail) {
          b.at(-2, 0, -0.06, () => starOfDavid(b, 0.36, 0, 3.6, 0));
          b.sign('ETZ AHAYİM SİNAGOGU', 2.6, 0.32, { x: 2.2, y: 2, z: -0.06, background: '#efe6d2', color: '#5a4526' });
        }
      });
    });
    b.at(0.8, 0, -0.4, () => synagogue(b, { w: 11, depth: 15, style: 'old' }));
    // Midrash of the Ashkenazi community.
    b.at({ x: -12.4, z: -3.4 }, () => {
      const windows = [1.6, 4, 6.4].flatMap((x) => [0.9, 4.1].map((y) => ({ x, y, w: 1, h: 1.7, shape: 'round' as const, window: { panes: [2, 3] as Vec2, surround: 0.14, frame: 'wood-dark' } })));
      b.collideBox(8, 6.4, 7);
      b.mat('plaster', '#e2cfa6').box(8, 6.4, 6.9, { z: 0.05, skip: 'bf' }).wall(8, 6.4, 0.4, windows, { z: -3.5 });
      b.mat('roof-tile').roof('hip', 8, 7, 1.6, { y: 6.4, overhang: 0.5, thickness: 0.12 });
    });
    if (b.lod < 2) {
      if (b.detail) for (const [x, z] of [[14, -6.5], [10.3, 0], [-3, 11.4], [-6, -8], [6.5, -9]] as const) drawProp(b, 'tub-olive', { x, z, s: 1.3 });
      b.mat('grass').polygon(PLOT.map(([x, z]) => [x * 0.97, 0.03, z * 0.97] as [number, number, number]).reverse());
      b.mat('paving-slab').box(3, 0.08, 4, { x: 1.4, z: -10, skip: 'b' });
    }
    b.anchor('door.main', [0.5, 0, -13.5]).light([0.5, 3, -13], { intensity: 70, range: 9, when: 'night' });
  },
} satisfies LandmarkBuilder;
