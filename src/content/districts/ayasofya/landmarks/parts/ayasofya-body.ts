import type { ModelBuilderApi } from '@contracts';
import { inscription, littleDome, moulding, type Parts, rectOutline, woodenDoor } from '@kit/ottoman/index.ts';
import { BAND } from '@kit/ottoman/shapes.ts';
import { flat, PALE, ROSE, row, triple, wall } from './walls.ts';

/** Half width of the body, its half length, eaves of the galleries, half width and height of the nave block, height of the buttress towers. */
export const W = 37.4, L = 38.6, EAVES = 22.6, NAVE = 22.5, NAVE_H = 31, TOWER = 36;
/** Walls reach below the floor: the ground around the building is not quite level. */
const DEEP = -1.6;

/** Galleries on both flanks, the east wall and the roofs between them and the nave. */
export function body(b: ModelBuilderApi, parts: Parts): void {
  for (const s of [-1, 1] as const) {
    // Frame of the flank: +X runs along the wall. Between the towers three bays, outside of them one long bay each.
    parts.at(b, { x: s * W, z: 0, ry: (-s * Math.PI) / 2 }, () => {
      const middle = [...row(4, 5.6, 3, 1.9, 3.4), ...triple(-5.8, 11.6, 2.1, 5.2), ...triple(5.8, 11.6, 2.1, 5.2), ...row(5, 4.4, 18.6, 1.5, 2.2)];
      parts.at(b, { x: 0, y: DEEP, z: 0 }, () => wall(b, parts, { len: 23, h: EAVES - DEEP, windows: middle.map((v) => ({ ...v, y: v.y - DEEP })) }));
      for (const e of [-1, 1]) {
        const outer = [...row(3, 6.2, 3, 1.9, 3.4), ...triple(-4.6, 11.6, 2, 5), ...triple(4.6, 11.6, 2, 5), ...row(4, 4.6, 18.6, 1.5, 2.2)];
        parts.at(b, { x: e * 28.6, y: DEEP, z: 0 }, () => wall(b, parts, { len: 20, h: EAVES - DEEP, windows: outer.map((v, i) => ({ ...v, y: v.y - DEEP, blind: (i + (e + s) / 2) % 5 === 1 && v.y < 10 })) }));
      }
    });
  }
  parts.at(b, { x: 0, y: DEEP, z: L, ry: Math.PI }, () => {
    const side = (x: number) => [...row(3, 7.4, 4, 2, 3.6, x), ...triple(x - 4.2, 13, 2, 5), ...triple(x + 5, 13, 2, 5)];
    wall(b, parts, { len: 2 * W, h: EAVES - DEEP, windows: [...side(-23), ...side(23)] });
  });
  b.mat('plaster', ROSE).quad([W, 15, -L], [-W, 15, -L], [-W, EAVES, -L], [W, EAVES, -L]);
  moulding(b, rectOutline(2 * W, 2 * L), EAVES - 0.7, 1.2);
  if (b.detail) moulding(b, rectOutline(2 * W, 2 * L), 9.6, 1, BAND);
  // Lead over the galleries, climbing to the nave.
  const top = 27.4;
  b.mat('lead').mirrorX(() => {
    b.quad([NAVE, top, L], [W + 0.5, EAVES, L + 0.4], [W + 0.5, EAVES, -L - 0.4], [NAVE, top, -L]);
    b.mat('plaster', ROSE).tri([NAVE, EAVES, -L], [NAVE, top, -L], [W, EAVES, -L]).tri([NAVE, EAVES, L], [W, EAVES, L], [NAVE, top, L]).mat('lead');
  });
  b.collideBox(2 * W, EAVES, 2 * L, { y: 0 });
  if (b.lod < 2) for (const x of [-30, 30]) for (const z of [-28.5, -4, 4, 28.5]) b.at(x, 24.2, z, () => littleDome(b, 2.5, { alem: false, stone: 'plaster' }));

  // Nave between the galleries; its west wall carries the great window of the emperors' gallery.
  parts.at(b, { x: 0, y: EAVES, z: -L - 0.02 }, () => wall(b, parts, {
    len: 2 * NAVE, h: NAVE_H - EAVES, deep: 0.7,
    windows: [{ x: 0, y: 0.6, w: 3.6, h: 6.4 }, { x: 4.3, y: 0.6, w: 3.4, h: 5.2 }, { x: -4.3, y: 0.6, w: 3.4, h: 5.2 }, ...row(2, 25, 1.6, 2, 3.6), ...row(2, 35, 1.6, 2, 3.6)],
  }));
  parts.at(b, { x: 0, y: EAVES, z: L + 0.02, ry: Math.PI }, () => wall(b, parts, { len: 2 * NAVE, h: NAVE_H - EAVES, windows: [...row(2, 26, 2.4, 2, 3.4), ...row(2, 36, 2.4, 2, 3.4)] }));
  b.mirrorX(() => b.mat('plaster', ROSE).quad([NAVE, EAVES, L], [NAVE, EAVES, -L], [NAVE, NAVE_H, -L], [NAVE, NAVE_H, L]));
  b.mat('lead').box(2 * NAVE + 0.7, 0.45, 2 * L + 0.7, { y: NAVE_H - 0.1, skip: 'b' });
  if (b.detail) moulding(b, rectOutline(2 * NAVE, 2 * L), NAVE_H - 0.6, 0.8);
  b.collideBox(2 * NAVE, NAVE_H - EAVES, 2 * L, { y: EAVES });
  // Stair turrets on the west gable.
  if (b.lod < 2) for (const x of [-10.2, 10.1]) b.at(x, NAVE_H, -35.2, () => littleDome(b, 1.6, { drum: 1.3, stone: 'plaster' }));
}

/** The four towers that Sinan and his forerunners set against the thrust of the dome. */
export function towers(b: ModelBuilderApi, parts: Parts): void {
  const out = W + 1.3, long = out - 17, mid = (out + 17) / 2, w = 7.2;
  b.mirrorX(() => {
    for (const z of [-15, 15]) b.at(mid, 0, z, () => {
      b.mat('plaster', ROSE).box(long, TOWER - DEEP, w, { y: DEEP, skip: 'b' });
      // Stepped foot against the street, where the wall is thickest.
      if (b.lod < 2) b.mat('plaster', '#c4927c').box(1.1, 9 - DEEP, w + 1.4, { x: long / 2 + 0.3, y: DEEP, skip: 'bl' }).mat('lead').quad([long / 2 + 0.86, 9, -w / 2 - 0.7], [long / 2, 10.2, -w / 2 - 0.7], [long / 2, 10.2, w / 2 + 0.7], [long / 2 + 0.86, 9, w / 2 + 0.7]);
      moulding(b, rectOutline(long, w), TOWER - 0.75, 1.1);
      if (b.detail) moulding(b, rectOutline(long, w), EAVES + 1, 0.9, BAND);
      b.at({ y: TOWER - 0.05, ry: Math.PI / 2 }, () => b.mat('lead').roof('gable', w, long, 1.9, { overhang: 0.45 }));
      b.collideBox(long, TOWER, w);
    });
  });
  if (b.lod === 2) return;
  for (const s of [-1, 1]) for (const z of [-15, 15]) parts.at(b, { x: s * (out + 0.02), z, ry: (-s * Math.PI) / 2 }, () => {
    for (const [y, h] of [[13, 2.4], [20, 2.4], [28.6, 2.9]] as const) parts.add(`slit${h}`, { x: 0, y, z: 0 }, (p) => { p.mat('window').box(1, h, 0.06, { z: -0.02, skip: 'bk' }).mat('limestone-pale').box(1.5, 0.3, 0.2, { y: h, z: -0.08, skip: 'k' }).box(1.5, 0.2, 0.2, { y: -0.2, z: -0.08, skip: 'k' }); });
  });
}

/** Inner narthex with the gallery above it, the low outer one, and the piers that stride over both. */
export function narthex(b: ModelBuilderApi, parts: Parts): void {
  const z0 = -49.6, z1 = -57.2, high = 20.6;
  parts.at(b, { x: 0.3, y: 0, z: z0 }, () => wall(b, parts, {
    len: 2 * W - 0.6, h: high, tint: ROSE, deep: 0.7,
    windows: [...triple(0.8, 11.4, 2.7, 6.6), ...triple(-13.4, 11.8, 2, 5), ...triple(15, 11.8, 2, 5), ...triple(-27.5, 11.8, 2, 5), ...triple(28.4, 11.8, 2, 5)],
  }));
  b.mat('plaster', ROSE).mirrorX(() => {
    b.quad([W, DEEP, -L], [W, DEEP, z0], [W, high, z0], [W, high, -L]);
    b.tri([W, high, -L], [W, high, z0], [W, EAVES - 0.4, -L]);
  });
  b.mat('lead').quad([W + 0.4, high, z0 - 0.4], [-W - 0.4, high, z0 - 0.4], [-W - 0.4, EAVES - 0.3, -L], [W + 0.4, EAVES - 0.3, -L]);
  moulding(b, [[-W, z0], [W, z0]].reverse() as [number, number][], high - 0.72, 1, undefined, false);
  b.collideBox(2 * W, high, 11, { z: -44.1 });

  // Outer narthex: bare stone and brick, five doors of which one is in use.
  const mid = 3, len = 65, low = 8.2;
  parts.at(b, { x: mid, y: DEEP, z: z1 }, () => wall(b, parts, {
    len, h: low - DEEP, mat: 'brick-byzantine', tint: '#cdb096',
    windows: [-28, -23, -16.6, -9.2, 14.7, 20, 27.5, 31].map((x) => ({ x: x - 0.6, y: 3.2 - DEEP, w: 1.7, h: 3 })),
  }));
  b.mat('brick-byzantine', '#cdb096');
  b.quad([mid + len / 2, DEEP, z0], [mid + len / 2, DEEP, z1], [mid + len / 2, low, z1], [mid + len / 2, low + 1.6, z0]);
  b.quad([mid - len / 2, DEEP, z1], [mid - len / 2, DEEP, z0], [mid - len / 2, low + 1.6, z0], [mid - len / 2, low, z1]);
  b.mat('lead').quad([mid + len / 2 + 0.3, low, z1 - 0.35], [mid - len / 2 - 0.3, low, z1 - 0.35], [mid - len / 2 - 0.3, low + 1.7, z0], [mid + len / 2 + 0.3, low + 1.7, z0]);
  b.collideBox(len, low, 7.8, { x: mid, z: -53.4 });
  if (b.detail) {
    moulding(b, [[mid + len / 2, z1], [mid - len / 2, z1]], low - 0.6, 0.8, undefined, false);
    for (const y of [2.4, 6.7]) b.mat('limestone', '#cfc2a8').box(len, 0.24, 0.12, { x: mid, y, z: z1 - 0.03, skip: 'k' });
  }
  // Main gate in the axis between the two inner piers.
  parts.at(b, { x: 1.1, z: z1 - 0.1 }, () => {
    if (b.lod === 2) return;
    b.mat('marble').box(5.4, 6.7, 0.5, { z: -0.15, skip: 'bk' }).mat('marble-grey').box(5.9, 0.5, 0.9, { y: 6.6, z: -0.3 });
    b.mat('wood-dark').box(3.3, 5.2, 0.12, { z: -0.42, skip: 'bk' });
    if (b.detail) { b.at(0, 0, -0.5, () => woodenDoor(b, 3.2, 5.1)); inscription(b, 3.6, 0.8, { y: 5.5, z: -0.5 }); }
    b.anchor('door.main', [0, 0, -2.2]).light([0, 4.6, -3], { color: '#ffd49a', intensity: 160, range: 16, when: 'night' });
  });
  for (const [x, w] of [[-23.5, 2.9], [-9.6, 3.2], [-2.5, 2.5], [4.7, 2.5], [12, 2.5], [26.8, 2.5]] as const) pier(b, x, w);
}

/** Pier with a flying arch over the outer narthex to the wall behind it. */
function pier(b: ModelBuilderApi, x: number, w: number): void {
  const front = -61.4, back = -49.5, top = 12.4, face = 9.4;
  b.at({ x }, () => {
    b.mat('ashlar-rough', '#cbb79a').box(w, face - DEEP, 4.4, { y: DEEP, z: front + 2.2, skip: 'b' });
    if (b.lod === 2) return;
    // Shoulder that climbs from the pier to the wall.
    for (const s of [-1, 1]) {
      const pts = [[front, face], [front + 4.4, face - 0.8], [back, 9], [back, top + 2.6], [front + 1.2, face + 1]] as const;
      const p = pts.map(([z, y]) => [s * (w / 2), y, z] as [number, number, number]);
      b.polygon(s > 0 ? p : p.reverse());
    }
    b.mat('lead').quad([w / 2 + 0.12, face, front - 0.12], [-w / 2 - 0.12, face, front - 0.12], [-w / 2 - 0.12, face + 1.05, front + 1.2], [w / 2 + 0.12, face + 1.05, front + 1.2]);
    b.quad([w / 2 + 0.12, face + 1.05, front + 1.2], [-w / 2 - 0.12, face + 1.05, front + 1.2], [-w / 2 - 0.12, top + 2.65, back], [w / 2 + 0.12, top + 2.65, back]);
    b.collideBox(w, face, 4.4, { z: front + 2.2 });
    if (b.detail) { b.mat('plaster-worn', PALE); flat(b, [[-w * 0.28, 0], [-w * 0.28, 4.4], [0, 5.1], [w * 0.28, 4.4], [w * 0.28, 0]], 0, 1.4, front - 0.03); }
  });
}
