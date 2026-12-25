import type { LandmarkBuilder, Vec2 } from '@contracts';
import { inscription, Parts, woodenDoor } from '@kit/ottoman/index.ts';
import { crestRow, TOPKAPI, twinTowerGate } from '@kit/palace/index.ts';
import { porch } from './parts/porch.ts';
import { range, RUBBLE, windows } from './parts/range.ts';

/** Axis of the passage: the gate does not stand in the middle of its block. */
const GATE = 3.05, PASS = 4.6;
const EAST: readonly Vec2[] = [[22.4, -5.4], [GATE + PASS / 2, -5.4], [GATE + PASS / 2, 8], [22.4, 8]];
const WEST: readonly Vec2[] = [[GATE - PASS / 2, -5.4], [-22, -5.4], [-22, 8], [GATE - PASS / 2, 8]];

/**
 * Gate of Salutation: two octagonal towers with pointed caps (1524) beside a battlemented gatehouse, gatekeepers' rooms behind it and a
 * painted porch towards the second court. Origin = middle of the map outline, -Z looks to the first court. Plan and spacing of the towers from the map.
 */
export default {
  build(b) {
    const parts = new Parts();
    parts.at(b, { x: GATE, z: -8.8 }, () => {
      twinTowerGate(b, { w: 13.7, h: 10.6 }, parts);
      if (b.lod < 2) { inscription(b, 2.2, 1, { y: 9.1, z: -3.6 }, '#1f4436'); inscription(b, 3.4, 0.7, { y: 5.75, z: -3.62 }, '#8c342b'); }
    });
    // Battlemented wall to both sides of the towers.
    for (const [x0, x1] of [[22.4, GATE + 9], [GATE - 9, -22]] as const) {
      const w = x0 - x1, x = (x0 + x1) / 2;
      b.mat(...RUBBLE).box(w, 8.2, 1.8, { x, z: -10.6, skip: 'b' }).collideBox(w, 8.2, 1.8, { x, z: -10.6 });
      b.at(x, 8.2, -11.5, () => crestRow(b, { plan: [[w / 2, 0], [-w / 2, 0]], closed: false, h: 1.2, step: 1.5, t: 0.6, stone: TOPKAPI.trim }));
      b.mat(...RUBBLE).box(w, 7, 4.3, { x, z: -7.5, skip: 'bf' }).mat('lead').box(w, 0.1, 4.3, { x, y: 7, z: -7.5, skip: 'b' });
      parts.at(b, { x, z: -11.5 }, () => windows(b, parts, { y: 4.6, w: 0.9, h: 1.5, every: 3.4, kind: 'grille' }, w));
    }
    for (const plan of [EAST, WEST]) range(b, parts, { plan, h: 7.2, rows: [{ y: 1.1, w: 1.2, h: 2.1, every: 3.3, kind: 'grille', on: (i) => i !== 0 }] });
    // Vaulted passage, dark and cool, with doors to the rooms of the gatekeepers.
    b.mat('plaster', '#e2d5bd').box(PASS, 1.8, 13.4, { x: GATE, y: 5.4, z: 1.3, skip: 'rl' }).mat('lead').box(PASS + 1, 0.6, 13.6, { x: GATE, y: 7.2, z: 1.3 });
    if (b.detail) for (const s of [1, -1]) for (const z of [-2, 4]) b.at({ x: GATE + s * (PASS / 2), z, ry: s > 0 ? Math.PI / 2 : -Math.PI / 2 }, () => woodenDoor(b, 1.2, 2.2, -0.04));
    parts.at(b, { x: 0.2, z: 12, ry: Math.PI }, () => porch(b, parts, { length: 44, depth: 4, bays: 11, columnH: 3.6, top: 5.8, rise: 1.1 }));
    b.light([GATE, 4.6, 2], { color: '#ffcf90', intensity: 180, range: 14, when: 'night' });
    b.light([GATE, 1, -22], { color: '#ffd9a3', intensity: 520, range: 30, when: 'night', direction: [0, 0.7, 0.7], angle: 0.8 });
    b.anchor('photo.1', [GATE, 0, -34], Math.PI).anchor('photo.2', [GATE + 7, 0, -28], Math.PI).anchor('queue.1', [GATE + 1, 0, -15], Math.PI);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
