import type { LandmarkBuilder } from '@contracts';
import { drum, facade, leadDome, minaret, moulding, Parts, portico, rectOutline, woodenDoor } from '@kit/ottoman/index.ts';

/**
 * Cihangir Mosque: the 1889 rebuilding, a single dome on a square hall with two slim minarets, on a terrace above the strait.
 * Footprint about 19 x 32 m from the map. Origin: middle of the footprint; the porch looks to −Z.
 */
const HALL = 17, H = 12, Z = 4, PORCH = 6, STONE = 'limestone-pale';

export default {
  build(b) {
    const parts = new Parts(), front = Z - HALL / 2, depth = HALL + PORCH + 3, mid = Z - PORCH / 2;
    b.mat('plaza-stone').box(HALL + 2, 0.6, depth, { z: mid }).collideBox(HALL + 2, 0.6, depth, { z: mid });
    parts.at(b, { x: 0, y: 0.6, z: Z }, () => {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        parts.at(b, { x: (-HALL / 2) * Math.sin(a), z: (-HALL / 2) * Math.cos(a), ry: a }, () => facade(b, {
          length: HALL, h: H, thickness: 1.2, stone: STONE,
          rows: [{ kind: 'grille', w: 1.5, h: 2.6, y: 1.1, count: k === 0 ? 2 : 3 }, { kind: 'lattice', w: 1.3, h: 2.6, y: 6.6, count: k === 0 ? 2 : 3 }],
        }, parts));
      }
      moulding(b.mat(STONE), rectOutline(HALL, HALL), H - 0.6, 0.9);
      b.mat('lead').box(HALL - 0.2, 0.2, HALL - 0.2, { y: H - 0.05, skip: 'b' });
      parts.at(b, { x: 0, y: H, z: 0 }, () => drum(b, { r: 7.4, h: 2.6, windows: 12, buttresses: true, stone: STONE }, parts));
      b.at(0, H + 2.6, 0, () => leadDome(b, { r: 7.45, rise: 6, alem: 2 }));
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.at((x * HALL) / 2 - x * 0.9, H, (z * HALL) / 2 - z * 0.9, () => { b.mat(STONE).cylinder(0.8, 1.8, { segments: 8 }); b.at(0, 1.8, 0, () => leadDome(b, { r: 0.85, rise: 0.8, alem: 0.6 })); });
      parts.at(b, { x: 0, z: -HALL / 2 - PORCH }, () => portico(b, { bays: 3, bay: HALL / 3.1, depth: PORCH, columnH: 4.4, stone: STONE, capital: 'lozenge' }, parts));
      parts.at(b, { x: 0, z: -HALL / 2 - 0.03 }, () => b.at({ z: -0.2 }, () => woodenDoor(b, 1.8, 3)));
      for (const s of [-1, 1]) b.at(s * (HALL / 2 + 0.3), 0, -HALL / 2 - 0.4, () => minaret(b, { height: 36, radius: 0.95, balconies: 1, style: 'baroque', base: 11 }));
    });
    parts.flush(b, b.lod === 0 ? 5 : 2);
    for (const s of [1, -1]) b.light([s * 12, 0.5, Z], { color: '#ffce93', intensity: 420, range: 22, when: 'night', direction: [-s * 0.6, 0.8, 0], angle: 0.9 });
    b.anchor('door.main', [0, 0.6, front - 1]).anchor('sit.1', [6, 1.05, front - 0.6], 0).anchor('photo.1', [0, 0.6, Z + HALL / 2 + 2], Math.PI);
  },
} satisfies LandmarkBuilder;
