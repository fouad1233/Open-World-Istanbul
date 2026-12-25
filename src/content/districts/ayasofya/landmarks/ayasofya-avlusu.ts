import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { ablutionFountain, courtyardWall, drum, facade, gate, inscription, leadDome, littleDome, moulding, Parts, rectOutline, woodenDoor } from '@kit/ottoman/index.ts';

/**
 * Forecourt of Hagia Sophia: the fountain of Mahmud I (1740), his primary school, the clock house of the Fossati brothers (1853)
 * and the wall with the gate to the square. Origin: middle of the fountain; −X looks to the square. Positions from the map.
 */
function domedHouse(b: ModelBuilderApi, parts: Parts, o: { w: number; d: number; h: number; r: number; stone: string; tint: string; tall?: boolean }): void {
  const y = -1;
  for (const [len, off, ry] of [[o.w, o.d / 2, 0], [o.d, o.w / 2, Math.PI / 2], [o.w, o.d / 2, Math.PI], [o.d, o.w / 2, -Math.PI / 2]] as const) {
    const n = Math.max(2, Math.round(len / 3.2));
    parts.at(b, { x: -off * Math.sin(ry), y, z: -off * Math.cos(ry), ry }, () => facade(b, {
      length: len, h: o.h - y, thickness: 0.6, stone: o.stone, tint: o.tint, collide: false,
      rows: o.tall
        ? [{ kind: 'tall', w: 1.3, h: 2.8, y: 2.2, count: n }]
        : [{ kind: 'grille', w: 1.1, h: 1.7, y: 2.2, count: n, skip: (i: number) => ry === 0 && i === 1 }, { kind: 'lattice', w: 1, h: 1.5, y: 5.6, count: n }],
    }, parts));
  }
  b.collideBox(o.w, o.h, o.d);
  b.mat(o.stone, o.tint);
  moulding(b, rectOutline(o.w, o.d), o.h - 0.6, 0.9);
  b.mat('lead').box(o.w + 0.5, 0.2, o.d + 0.5, { y: o.h - 0.05 });
  parts.at(b, { x: 0, y: o.h + 0.1, z: 0 }, () => drum(b, { r: o.r, h: 1.3, windows: 8, buttresses: false }, parts));
  b.at(0, o.h + 1.35, 0, () => leadDome(b, { r: o.r + 0.15, alem: 1.3 }));
}

export default {
  build(b) {
    const parts = new Parts();
    b.mat('marble-grey').cylinder(7.4, 0.35, { y: -0.1, segments: 8, flat: true });
    parts.at(b, { x: 0, y: 0.2, z: 0 }, () => ablutionFountain(b, { r: 4.8, sides: 8, style: 'baroque' }, parts));
    // School: courses of stone and brick, a room for the pupils over a vaulted ground floor.
    parts.at(b, { x: -23.2, z: 24.4, ry: Math.PI / 2 - 0.05 }, () => {
      domedHouse(b, parts, { w: 10.2, d: 10.2, h: 8, r: 4, stone: 'limestone', tint: '#d8c9ac' });
      if (b.detail) for (const y of [1, 1.9, 4.6, 5.3, 7]) b.mat('brick-byzantine', '#b5735a').box(10.26, 0.22, 10.26, { y, skip: 'tb' });
      if (b.lod < 2) b.at(0, 0, -5.16, () => { woodenDoor(b, 1.3, 2.3); inscription(b, 1.8, 0.45, { y: 2.7, z: -0.03 }); });
    });
    // Clock house: pale plaster, tall windows, a dome that is wider than it needs to be.
    parts.at(b, { x: -20.6, z: -0.5, ry: Math.PI / 2 - 0.17 }, () => domedHouse(b, parts, { w: 13.2, d: 10.2, h: 6.4, r: 4.4, stone: 'plaster', tint: '#e2d3b6', tall: true }));
    b.at(-20.6, 6.5, -5.4, () => littleDome(b, 1.2, { drum: 0.4 }));
    // Wall and gate on the side of the square.
    parts.at(b, { x: -28.4, z: 12.7, ry: Math.PI / 2 }, () => {
      b.at(0, 0, 0, () => gate(b, { w: 3.6, style: 'baroque', leaves: false }));
      for (const s of [-1, 1]) parts.at(b, { x: s * 4.9, z: 0 }, () => courtyardWall(b, { length: 4.6, h: 3, windows: 1 }, parts));
    });
    parts.at(b, { x: -28.6, z: 36.8, ry: Math.PI / 2 }, () => courtyardWall(b, { length: 13, h: 3 }, parts));
    parts.flush(b);
    b.light([0, 3.4, 0], { color: '#ffd9a0', intensity: 140, range: 14, when: 'night' });
    b.anchor('photo.1', [-12, 0, -8], -2.1);
  },
} satisfies LandmarkBuilder;
