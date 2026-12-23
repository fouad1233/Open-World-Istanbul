import type { LandmarkBuilder, Vec2 } from '@contracts';
import { iznikPanel, Parts, woodenDoor } from '@kit/ottoman/index.ts';
import { porch } from './parts/porch.ts';
import { haremChimney, PLASTER, range, roofDome, RUBBLE } from './parts/range.ts';

const MANTLE: readonly Vec2[] = [[17.7, -13], [-18, -13], [-18, 21.4], [17.7, 21.4]];
const HALL: readonly Vec2[] = [[10.4, -27], [-9.6, -27], [-9.6, -13], [10.4, -13]];
const PAGES: readonly Vec2[] = [[75, -8], [17.7, -8], [17.7, 13.6], [75, 12.4]];
/** Pantry and treasury wards between the third and the fourth court; they look to the third court. */
const WARDS = [{ z: -46, plan: [[17, -11], [-16.4, -11], [-16, 12.6], [17.4, 9.6]] }, { z: -78, plan: [[12.6, -11.6], [-13, -11.4], [-12.6, 11.6], [13, 11.2]] }] as const;

/**
 * Privy Chamber with the holy relics under four domes, the ward of its pages, and the wards of pantry and treasury along the north side of the third
 * court. Origin = middle of the map outline of the relics' chamber, -Z looks south-east, +X south-west. Plan from the map.
 */
export default {
  build(b) {
    const parts = new Parts(), low = { y: 1, w: 1.3, h: 2.3, every: 4.2, kind: 'grille' as const }, high = { y: 4.9, w: 1.1, h: 1.6, every: 4.2, kind: 'lattice' as const };
    range(b, parts, { plan: MANTLE, h: 8.4, foot: 12, rows: [low, high] });
    for (const x of [8.4, -8.6]) for (const z of [-4.4, 12.6]) roofDome(b, parts, [x, 9.4, z], 6.2, 1.8);
    range(b, parts, { plan: HALL, h: 7, foot: 3, rows: [low] });
    for (const x of [5.4, -4.8]) roofDome(b, parts, [x, 8, -20], 3.9, 1);
    range(b, parts, { plan: PAGES, h: 6.6, foot: 4, wall: PLASTER, rows: [{ ...low, on: (i) => i === 0 }] });
    for (const x of [24, 33, 42]) roofDome(b, parts, [x, 7.6, 3], 3.3, 0.9);
    for (const x of [28, 37.6, 47, 60]) haremChimney(b, parts, x, 7.4, 8.4, 5);
    // Marble porch of the relics' chamber and the pages' ward.
    parts.at(b, { x: 32.4, z: -12.2 }, () => porch(b, parts, { length: 28, depth: 4.2, bays: 7, columnH: 4, top: 6, out: 1.6, rise: 0.8, colors: ['#efe7d4', '#a5604a'] }));
    parts.at(b, { x: 14.6, z: -20, ry: -Math.PI / 2 }, () => porch(b, parts, { length: 14, depth: 4.2, bays: 4, columnH: 4, top: 6.2, out: 1.4, rise: 0.8, colors: ['#efe7d4', '#a5604a'] }));
    if (b.detail) b.at({ x: 10.4, z: -20, ry: -Math.PI / 2 }, () => {
      b.mat('marble').box(3, 4, 0.3, { skip: 'kb' });
      woodenDoor(b, 1.9, 3.1, -0.17);
      for (const s of [1, -1]) iznikPanel(b, 2.2, 2.6, { x: s * 5.6, y: 1, z: -0.05 });
    });
    for (const { z, plan } of WARDS) parts.at(b, { x: -2, z, ry: -Math.PI / 2 }, () => {
      range(b, parts, { plan, h: 7, foot: 9, wall: RUBBLE, rows: [low, { y: -4.4, w: 1.2, h: 2, every: 4.6, on: (i) => i === 2 }] });
      parts.at(b, { x: 0, z: -15 }, () => porch(b, parts, { length: plan[0][0] - plan[1][0], depth: 4, bays: z === -46 ? 8 : 6, columnH: 3.6, top: 5.6, rise: 0.9 }));
      for (const x of z === -46 ? [10, 0, -10] : [6, -6]) roofDome(b, parts, [x, 8, 0], 3.4, 0.9);
    });
    b.light([26, 4, -10], { color: '#ffcf90', intensity: 140, range: 14, when: 'night' }).light([12.6, 4, -20], { color: '#ffcf90', intensity: 140, range: 14, when: 'night' });
    b.anchor('door.main', [16.8, 0, -20], -Math.PI / 2).anchor('queue.1', [18, 0, -19], Math.PI / 2).anchor('queue.2', [19, 0, -18.4], Math.PI / 2);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
