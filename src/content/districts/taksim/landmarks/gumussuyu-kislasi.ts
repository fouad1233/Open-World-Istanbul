import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { windowSet } from '@kit/church/index.ts';
import { bayCentres } from './parts/outline.ts';

/**
 * Gümüşsuyu barracks (1862), since 1946 the mechanical engineering faculty of the Technical University: three broad and two narrow wings round two courts.
 * Origin: middle of the block, first floor above the street. -Z = İnönü street (south). Plan 111 x 144 m from the map; the hill falls 15 m from right to left, the socle takes it up.
 */
const WALL = '#d9c391', TRIM = '#efe8d8', TILE = '#a65b41';
const EAVE = 17, DEEP = 13, ROWS = [-7.6, -3.2, 1.2, 5.4, 9.5, 13.3];
type Wing = readonly [x: number, z: number, w: number, d: number, sides: ReadonlyArray<0 | 1 | 2 | 3>];
/** Sides: 0 front, 1 left, 2 back, 3 right. */
const WINGS: readonly Wing[] = [
  [0, -60, 110, 23, [0, 1, 2, 3]], [0, -6, 104, 24, [0, 1, 2, 3]], [0, 45, 106, 20, [0, 1, 2, 3]], [-19.5, 62, 62, 20, [1, 2, 3]],
  [-43, -30, 20, 38, [1, 3]], [43, -30, 20, 38, [1, 3]], [-43, 20, 20, 30, [1, 3]], [43, 20, 20, 30, [1, 3]],
];

function wall(b: ModelBuilderApi, length: number, rows: readonly number[]): void {
  if (b.lod === 2) return;
  const n = Math.max(2, Math.round(length / 3.9));
  windowSet(b, { w: 1.35, h: 2.35, trim: ['stucco-white', TRIM], bars: [2, 1] }, bayCentres(length - 1.6, n).flatMap((x) => rows.map((y) => ({ x, y }))));
  b.mat('stucco-white', TRIM).box(length + 0.3, 0.35, 0.3, { y: 0.2, z: -0.05, skip: 'k' }).box(length + 0.5, 0.6, 0.6, { y: EAVE - 0.5, z: -0.05, skip: 'k' }).box(length + 0.2, 0.22, 0.2, { y: 8.6, z: -0.04, skip: 'k' });
}

export default {
  build(b) {
    for (const [x, z, w, d, sides] of WINGS) b.at(x, 0, z, () => {
      b.mat('plaster', WALL).box(w, EAVE, d, { skip: 'bt' }).mat('ashlar-rough', '#ab9c80').box(w + 0.3, DEEP, d + 0.3, { y: -DEEP, skip: 'b' });
      b.mat('roof-tile-marseille', TILE).roof('hip', w, d, 5.2, { y: EAVE, overhang: 0.7 });
      b.collideBox(w, EAVE + DEEP, d, { y: -DEEP });
      for (const side of sides) {
        const across = side % 2 === 0, turn = [0, Math.PI / 2, Math.PI, -Math.PI / 2][side]!;
        b.at({ ry: turn }, (c) => c.at(0, 0, -(across ? d : w) / 2 - 0.02, (e) => wall(e, across ? w : d, ROWS.slice(side === 1 ? 0 : 2))));
      }
    });
    // Middle of the front: slightly raised, pilasters, pediment, the gate.
    b.at(0, 0, -71.5, (c) => {
      c.mat('plaster', WALL).box(21, EAVE + 2, 3, { z: 0.4, skip: 'b' }).mat('ashlar-rough', '#ab9c80').box(21.3, DEEP, 3.2, { y: -DEEP, z: 0.4, skip: 'b' });
      if (c.lod === 2) return;
      c.at(0, 0, -1.12, (d) => {
        d.mat('stucco-white', TRIM);
        for (const x of [-10, -6.2, -2.6, 2.6, 6.2, 10]) d.box(0.9, EAVE + 1.4, 0.35, { x, y: 0.3, skip: 'bk' });
        d.box(21.8, 0.8, 0.9, { y: EAVE + 1.4 });
        d.at({ y: EAVE + 2.2, z: 0.6, rx: -Math.PI / 2 }, (e) => e.extrude([[-10.8, 0], [10.8, 0], [0, 3.6]], 0.9));
        windowSet(d, { w: 1.5, h: 2.6, trim: ['stucco-white', TRIM], bars: [2, 2] }, [-8.1, -4.4, 0, 4.4, 8.1].flatMap((x) => [5.4, 9.5, 13.3].map((y) => ({ x, y, z: -0.03 }))));
        d.mat('wood-dark').box(3, 4, 0.2, { y: 0.6, z: -0.05 }).mat('stucco-white', TRIM).box(4.4, 0.4, 1.6, { y: 4.7, z: -0.6 });
        d.sign('MAKİNA FAKÜLTESİ', 7.5, 0.7, { y: 4.72, z: -1.46, background: '#efe8d8', color: '#33302a', font: 'serif', glow: 0 });
      });
    });
    for (const x of [-40, -20, 20, 40]) b.light([x, 2, -76], { color: '#ffd9a6', intensity: 260, range: 22, when: 'night' });
    b.anchor('door.main', [0, 0.6, -74], 0);
  },
} satisfies LandmarkBuilder;
