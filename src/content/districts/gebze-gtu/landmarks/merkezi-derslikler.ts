import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { body, rect } from './parts/body.ts';
import { over, plain, punched, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Skin } from './parts/front.ts';
import { CONCRETE, WHITE } from './parts/skins.ts';

/**
 * Central lecture halls: a long glazed street under a green roof that falls from one end to the other, five halls behind it like the fingers of a hand
 * with lawns on their roofs. Origin: middle of the footprint; -Z looks east to the avenue. Plan: OpenStreetMap; form after the official campus map
 * (no photograph found).
 */
const GREEN: Skin = ['grass', '#8fa66a'], FRAME: Skin = ['metal-painted', '#c9d3d4'];
const HALLS: readonly (readonly [x: number, w: number, to: number])[] = [[34, 11.8, 2], [21.3, 13.5, 20.6], [3.4, 9.9, 20.6], [-15.4, 11, 22], [-33.4, 11, 20.7]];
const [L, Z0, Z1] = [79.6, -22.2, -17], [HIGH, LOW] = [8.6, 4.6];
const edge = (x: number): number => LOW + ((HIGH - LOW) * (x + L / 2)) / L;

export default {
  build(b) {
    street(b);
    const small: Dress = punched({ wall: WHITE, size: [2.6, 0.8], sill: 2.4, every: 4.6, glazing: { grid: [3, 1] } });
    for (const [x, w, to] of HALLS) {
      const y = Math.min(edge(x) - 1, 6), d = to - Z1;
      body(b, { plan: rect(x, Z1 + d / 2, w, d), storeys: [y], parapet: 0.45, coping: WHITE, roof: GREEN, wall: plain(WHITE), sides: { left: small, right: small, back: over(plain(CONCRETE), (f) => f.b.lod < 2 && doorway(f, { w: 2.2, h: 2.3, d: 0.08, steps: 1 })) } });
    }
  },
} satisfies LandmarkBuilder;

/** The glazed street: panes that follow the slope, a white rim, slanting posts in front, an open passage in the middle. */
function street(b: ModelBuilderApi): void {
  const gate: readonly [number, number] = [-3, 3.4], cut = (from: number, to: number): void => {
    const plan: readonly Vec2[] = [[from, Z0], [to, Z0], [to, Z1], [from, Z1]], n = Math.round((to - from) / 3.3), step = (to - from) / n;
    b.collideBox(to - from, edge(from), Z1 - Z0, { x: (from + to) / 2, z: (Z0 + Z1) / 2 });
    for (const [z, s] of [[Z0, 1], [Z1, -1]] as const) for (let i = 0; i < n; i++) {
      const [x0, x1] = [from + step * i, from + step * (i + 1)], [y0, y1] = [edge(x0), edge(x1)];
      b.mat('window', '#5f7f8c');
      if (s > 0) b.quad([x1, 0.35, z], [x0, 0.35, z], [x0, y0, z], [x1, y1, z]);
      else b.quad([x0, 0.35, z], [x1, 0.35, z], [x1, y1, z], [x0, y0, z]);
      if (b.lod === 2) continue;
      b.mat(...FRAME).box(0.12, y0 - 0.3, 0.14, { x: x0, y: 0.35, z: z - s * 0.05, skip: 'tb' });
      if (!b.detail) continue;
      for (const k of [1 / 3, 2 / 3]) b.box(0.05, y0 - 0.4, 0.08, { x: x0 + step * k, y: 0.35, z: z - s * 0.04, skip: 'tb' });
      for (let y = 2; y < y0 - 0.4; y += 1.55) b.box(step, 0.06, 0.08, { x: (x0 + x1) / 2, y, z: z - s * 0.04, skip: 'lr' });
      // Every bay has one brace, up and down in turn.
      if (s > 0) b.tube(i % 2 ? [[x0, 0.4, z - 0.12], [x1, y1 - 0.2, z - 0.12]] : [[x0, y0 - 0.2, z - 0.12], [x1, 0.4, z - 0.12]], 0.06, { segments: 5 });
    }
    for (const x of [from, to]) if (b.lod < 2) b.mat(...WHITE).box(0.3, edge(x), Z1 - Z0, { x, z: (Z0 + Z1) / 2, skip: 'tb' });
    b.mat(...CONCRETE).extrude(plan, 0.35, { caps: 'none' });
  };
  cut(-L / 2, gate[0]);
  cut(gate[1], L / 2);
  // Green roof with its white rim, one sheet over halls and passage.
  const [a, c] = [-L / 2 - 0.4, L / 2 + 0.4], [f, k] = [Z0 - 1.3, Z1 + 0.6], t = 0.55;
  b.solid(() => b.mat(...GREEN).quad([a, edge(a) + t, k], [c, edge(c) + t, k], [c, edge(c) + t, f], [a, edge(a) + t, f]));
  b.mat(...WHITE);
  b.quad([c, edge(c), f], [a, edge(a), f], [a, edge(a) + t, f], [c, edge(c) + t, f]).quad([a, edge(a), k], [c, edge(c), k], [c, edge(c) + t, k], [a, edge(a) + t, k]);
  b.quad([a, edge(a), f], [a, edge(a), k], [a, edge(a) + t, k], [a, edge(a) + t, f]).quad([c, edge(c), k], [c, edge(c), f], [c, edge(c) + t, f], [c, edge(c) + t, k]);
  b.quad([a, edge(a), f], [c, edge(c), f], [c, edge(c), k], [a, edge(a), k]);
  b.solid(() => b.mat('granite', '#aaa59d').box(gate[1] - gate[0], 0.3, Z1 - Z0 + 3, { x: (gate[0] + gate[1]) / 2, z: (Z0 + Z1) / 2 }));
  if (b.detail) b.at(10, 0.6, Z0 - 2.4, () => {
    b.mat(...CONCRETE).box(6.2, 0.7, 0.3, { y: -0.6 });
    b.mat('metal-painted', '#22314e').text('MERKEZİ DERSLİKLER', 0.42, { y: 0.12, depth: 0.08 });
  });
  b.light([0.2, 3.4, Z0 - 1], { color: '#ffe6bd', intensity: 120, range: 15, when: 'night' }).anchor('door.main', [0.2, 0.3, Z0 - 1.4], 0);
}
