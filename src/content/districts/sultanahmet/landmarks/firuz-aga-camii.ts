import type { LandmarkBuilder } from '@contracts';
import { drum, facade, inscription, leadDome, minaret, moulding, Parts, portico, rectOutline, woodenDoor } from '@kit/ottoman/index.ts';

/**
 * Firuz Ağa Mosque, 1491, founded by the treasurer of Bayezid II: one room, one dome, a porch of three bays. Outline 15 x 20 m from the
 * map. Origin: middle of the outline; the porch looks to −Z; the minaret stands on the left of whoever enters, as in the real one.
 */
const HALL = 14.8, H = 9.2, Z = 2.5, PORCH = 4.6, STONE = 'limestone-pale';

export default {
  build(b) {
    const parts = new Parts(), front = Z - HALL / 2;
    b.mat('plaza-stone').box(HALL + 1.2, 0.5, HALL + PORCH + 1, { z: Z - PORCH / 2 }).collideBox(HALL + 1.2, 0.5, HALL + PORCH + 1, { z: Z - PORCH / 2 });
    b.at(0, 0, front - PORCH - 0.9, () => b.mat('marble-grey').box(5, 0.25, 0.8));
    parts.at(b, { x: 0, y: 0.5, z: Z }, () => {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        parts.at(b, { x: (-HALL / 2) * Math.sin(a), z: (-HALL / 2) * Math.cos(a), ry: a }, () => facade(b, {
          length: HALL, h: H, thickness: 1.2, stone: STONE,
          rows: k === 0 ? [{ kind: 'grille', w: 1.4, h: 2.2, y: 1.1, count: 2 }] : [{ kind: 'grille', w: 1.4, h: 2.2, y: 1.1, count: 2 }, { kind: 'lattice', w: 1.1, h: 1.7, y: 5.5, count: 2 }],
        }, parts));
      }
      moulding(b.mat(STONE), rectOutline(HALL, HALL), H - 0.6, 0.9);
      b.mat('lead').box(HALL - 0.2, 0.2, HALL - 0.2, { y: H - 0.05, skip: 'b' });
      // Low octagon with small windows, then the dome.
      parts.at(b, { x: 0, y: H, z: 0 }, () => drum(b, { r: 6.7, h: 1.7, windows: 8, buttresses: false, stone: STONE }, parts));
      b.at(0, H + 1.7, 0, () => leadDome(b, { r: 6.75, rise: 5.1, alem: 1.9 }));
      parts.at(b, { x: 0, z: -HALL / 2 - PORCH }, () => portico(b, { bays: 3, bay: HALL / 3.05, depth: PORCH, columnH: 3.6, stone: STONE, capital: 'lozenge' }, parts));
      parts.at(b, { x: 0, z: -HALL / 2 - 0.03 }, () => {
        b.mat('marble').box(3, 4.4, 0.25, { z: -0.05 });
        b.at({ z: -0.2 }, () => { woodenDoor(b, 1.6, 2.6); if (b.detail) inscription(b, 2.2, 0.6, { y: 3.2, z: -0.02 }); });
      });
      b.at(HALL / 2 + 0.6, 0, -HALL / 2 + 1.3, () => minaret(b, { height: 28, radius: 1.05, balconies: 1, style: 'classical', base: 8.4 }));
    });
    parts.flush(b, b.lod === 0 ? 5 : 2);
    for (const s of [1, -1]) b.light([s * 11, 0.5, Z], { color: '#ffce93', intensity: 380, range: 18, when: 'night', direction: [-s * 0.6, 0.8, 0], angle: 0.9 });
    b.light([0, 4, front - PORCH / 2], { color: '#ffd9a0', intensity: 70, range: 9, when: 'night' });
    b.anchor('door.main', [0, 0.5, front - 0.9]).anchor('sit.1', [5.4, 0.95, front - 0.6], 0).anchor('sit.2', [-5.4, 0.95, front - 0.6], 0);
  },
} satisfies LandmarkBuilder;
