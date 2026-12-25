import type { LandmarkBuilder } from '@contracts';
import { drum, facade, leadDome, minaret, moulding, Parts, portico, rectOutline, woodenDoor } from '@kit/ottoman/index.ts';

/**
 * Sokollu Mehmed Pasha Mosque, Sinan, 1572: a dome on a hexagon over a wide hall, one minaret, and a courtyard with the domed
 * cells of the madrasa and a fountain. Origin: middle of the footprint; the courtyard gate looks to −Z.
 */
const W = 34, HALL_W = 20, HALL_D = 17, H = 13, ZH = 14, STONE = 'limestone-pale';

export default {
  build(b) {
    const parts = new Parts(), front = ZH - HALL_D / 2, gate = -24, len = front - gate, mid = (front + gate) / 2;
    b.mat('plaza-stone').box(W, 0.3, 48, { z: -0.5 }).collideBox(W, 0.3, 48, { z: -0.5 });
    parts.at(b, { x: 0, y: 0.3, z: ZH }, () => {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2, length = k % 2 ? HALL_D : HALL_W, off = (k % 2 ? HALL_W : HALL_D) / 2;
        parts.at(b, { x: -off * Math.sin(a), z: -off * Math.cos(a), ry: a }, () => facade(b, {
          length, h: H, thickness: 1.2, stone: STONE,
          rows: [{ kind: 'grille', w: 1.5, h: 2.6, y: 1.1, count: 3 }, { kind: 'lattice', w: 1.2, h: 2.2, y: 6, count: 3 }, { kind: 'lattice', w: 1, h: 1.6, y: 9.4, count: 4 }],
        }, parts));
      }
      moulding(b.mat(STONE), rectOutline(HALL_W, HALL_D), H - 0.6, 0.9);
      b.mat('lead').box(HALL_W - 0.2, 0.2, HALL_D - 0.2, { y: H - 0.05, skip: 'b' });
      parts.at(b, { x: 0, y: H, z: 0 }, () => drum(b, { r: 7.2, h: 2.8, windows: 12, buttresses: true, stone: STONE }, parts));
      b.at(0, H + 2.8, 0, () => leadDome(b, { r: 7.25, rise: 5.6, alem: 2.2 }));
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * 7.6, H, z * 6.2, () => leadDome(b, { r: 2.3, rise: 2, alem: 0.6 }));
      parts.at(b, { x: 0, z: -HALL_D / 2 - 5 }, () => portico(b, { bays: 5, bay: HALL_W / 5.1, depth: 5, columnH: 4.4, stone: STONE, capital: 'muqarnas' }, parts));
      parts.at(b, { x: 0, z: -HALL_D / 2 - 0.03 }, () => b.at({ z: -0.2 }, () => woodenDoor(b, 2, 3.2)));
      b.at(HALL_W / 2 + 0.7, 0, -HALL_D / 2 + 1, () => minaret(b, { height: 37, radius: 1.1, balconies: 1, style: 'classical', base: 12 }));
    });
    // Courtyard: cells on both sides under small domes, the gate wall towards the street.
    const side = len - 2, bays = Math.floor(side / 3.6);
    for (const s of [-1, 1]) parts.at(b, { x: s * (W / 2 - 4.4), y: 0.3, z: mid, ry: (s * Math.PI) / 2 }, () => portico(b, { bays, bay: side / bays, depth: 4.4, columnH: 3, stone: STONE, capital: 'lozenge' }, parts));
    for (const s of [-1, 1]) b.mat(STONE).box(0.6, 5.4, len, { x: s * (W / 2 - 0.3), z: mid }).collideBox(0.6, 5.4, len, { x: s * (W / 2 - 0.3), z: mid });
    for (const s of [-1, 1]) { const w = (W - 4) / 2, x = s * (2 + w / 2); b.mat(STONE).box(w, 5.4, 0.8, { x, z: gate }).collideBox(w, 5.4, 0.8, { x, z: gate }); }
    b.mat(STONE).box(4.6, 2.6, 1.4, { y: 4.2, z: gate });
    moulding(b.mat(STONE), rectOutline(4.8, 1.6), 6.6, 0.4);
    // Ablution fountain with its wide eaves.
    b.at(0, 0.3, mid - 2, () => {
      b.mat('marble').cylinder(2.3, 1.5, { segments: 12 }).collideCylinder(2.3, 1.5);
      if (b.detail) for (let i = 0; i < 8; i++) b.mat('marble').cylinder(0.14, 3.4, { x: Math.cos((i * Math.PI) / 4) * 3.1, z: Math.sin((i * Math.PI) / 4) * 3.1, segments: 8 });
      b.mat('lead').cone(4.2, 1.1, { y: 3.4, segments: 12 }).dome(1.6, { y: 4.3, rise: 1.1 });
    });
    parts.flush(b, b.lod === 0 ? 5 : 2);
    b.light([0, 5, gate - 1], { color: '#ffd9a0', intensity: 90, range: 11, when: 'night' });
    b.anchor('door.main', [0, 0.3, gate - 1]).anchor('sit.1', [3, 0.3, mid + 1], 0);
  },
} satisfies LandmarkBuilder;
