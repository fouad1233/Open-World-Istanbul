import type { LandmarkBuilder, Vec2 } from '@contracts';
import { iznikPanel, Parts, woodenDoor } from '@kit/ottoman/index.ts';
import { towerOfJustice } from '@kit/palace/index.ts';
import { porch } from './parts/porch.ts';
import { BANDED, range, roofDome, RUBBLE } from './parts/range.ts';

const HALL: readonly Vec2[] = [[13.3, -5.8], [-13.4, -5.8], [-13.4, 5.7], [13.3, 5.7]];
const TREASURY: readonly Vec2[] = [[-13.6, -11.4], [-45, -11.4], [-45, 1.6], [-28, 1.6], [-28, 6.2], [-13.6, 6.2]];

/**
 * Imperial Council Hall (Kubbealtı) with its three domes and gilded eaves, the Tower of Justice above it (42 m, belvedere of 1820) and the Outer
 * Treasury with eight domes. Origin = middle of the council hall, -Z looks to the second court (south-east). Plan from the map.
 */
export default {
  build(b) {
    const parts = new Parts();
    range(b, parts, { plan: HALL, h: 7.8, foot: 2, wall: ['limestone', '#ddd2ba'], rows: [{ y: 0.9, w: 1.4, h: 2.5, every: 4.3, kind: 'grille', on: (i) => i !== 2 }] });
    for (const x of [8.8, 0, -8.8]) roofDome(b, parts, [x, 8.7, 0], 3.9, 1.6);
    parts.at(b, { x: 0, z: -11 }, () => porch(b, parts, { length: 26.6, depth: 5.2, bays: 7, columnH: 4.2, top: 6.6, out: 2.6, rise: 1.4, colors: ['#efe7d4', '#6f8a7c'] }));
    parts.at(b, { x: 25, z: 0.8, ry: -Math.PI / 2 }, () => porch(b, parts, { length: 23.4, depth: 11.7, bays: 6, columnH: 4.2, top: 6.6, out: 2.2, rise: 1.6, colors: ['#efe7d4', '#6f8a7c'] }));
    if (b.detail) {
      // Gilded lattice and tiles beside the two doors of the council.
      for (const x of [4.4, -4.4]) b.at(x, 0, -5.8, () => { b.mat('marble').box(2.2, 3.5, 0.24, { skip: 'kb' }); woodenDoor(b, 1.5, 2.8, -0.14); });
      for (const x of [11.6, 0, -11.6]) iznikPanel(b, 2, 1.1, { x, y: 4.2, z: -5.85 });
      b.mat('gold').box(26.4, 0.18, 0.12, { y: 5.6, z: -5.86, skip: 'k' });
    }
    parts.at(b, { x: 8.6, z: 9.8 }, () => towerOfJustice(b, { h: 42, w: 8.2 }, parts));
    range(b, parts, { plan: TREASURY, h: 8.6, foot: 3, wall: BANDED, rows: [{ y: 1.2, w: 1.3, h: 2.2, every: 5, kind: 'grille' }, { y: 5.2, w: 1.1, h: 1.7, every: 5, kind: 'lattice' }] });
    for (const x of [-18, -25.4, -32.8, -40.2]) for (const z of [-8, -1.6]) roofDome(b, parts, [x, 9.6, z], 2.9, 0.9);
    if (b.lod < 2) b.at(-21, 0, -11.4, () => { b.mat('marble').box(2.6, 3.8, 0.3, { skip: 'kb' }); woodenDoor(b, 1.7, 3, -0.18); });
    // The foot of the tower and the passage to the harem behind the hall.
    b.mat(...RUBBLE).box(12, 6.6, 5.4, { x: -2, z: 8.4, skip: 'b' }).collideBox(12, 6.6, 5.4, { x: -2, z: 8.4 }).mat('lead').box(12.4, 0.25, 5.8, { x: -2, y: 6.6, z: 8.4 });
    b.light([0, 4, -8.4], { color: '#ffcf90', intensity: 170, range: 14, when: 'night' }).light([19, 4, 0], { color: '#ffcf90', intensity: 150, range: 14, when: 'night' });
    b.light([16, 7, -14], { color: '#ffd9a3', intensity: 900, range: 48, when: 'night', direction: [-0.2, 0.86, 0.46], angle: 0.5 });
    b.anchor('door.main', [4.4, 0, -7.2]).anchor('photo.1', [6, 0, -32], Math.PI).anchor('photo.2', [26, 0, -26], 2.6);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
