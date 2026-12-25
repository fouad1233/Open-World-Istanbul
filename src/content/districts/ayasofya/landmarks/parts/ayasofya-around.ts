import type { ModelBuilderApi, Vec2 } from '@contracts';
import { leadDome, minaret, moulding, type Parts, rectOutline } from '@kit/ottoman/index.ts';
import { PALE, ROSE, row, wall } from './walls.ts';

const DEEP = -2;

/** Two stout ones by Sinan in the west, the brick one of Mehmed II in the south-east, the slender one of Bayezid II in the north-east. */
export function minarets(b: ModelBuilderApi): void {
  for (const [x, z] of [[-33.2, -53.2], [39.2, -53.3]] as const) b.at(x, 0, z, () => {
    minaret(b, { height: 71, radius: 2.15, balconies: 1, style: 'fluted', base: 22, floors: [0.7] });
    plinth(b, 7.5, 19.5);
  });
  b.at(-32.9, 0, 43.6, () => {
    minaret(weathered(b), { height: 68, radius: 1.8, balconies: 1, style: 'brick', stone: 'brick-old', base: 24, floors: [0.72] });
    plinth(b, 7.4, 21);
  });
  b.at(39.6, 0, 52.9, () => { minaret(b, { height: 70, radius: 1.75, balconies: 1, style: 'classical', base: 21, floors: [0.72] }); plinth(b, 7.3, 18); });
}

/** The kit takes a material for the shaft but no tint, and fresh brick glows orange beside the faded render of the church. */
const weathered = (b: ModelBuilderApi): ModelBuilderApi => new Proxy(b, {
  get(target, key) {
    if (key === 'mat') return (id: string, tint?: string) => target.mat(id, tint ?? (id === 'brick-old' ? '#a98b7a' : undefined));
    const value: unknown = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});

/** Heavy square foot of a minaret with a lead slope. */
function plinth(b: ModelBuilderApi, w: number, h: number): void {
  const y = h - DEEP, t = w * 0.41;
  b.mat('ashlar-rough', PALE).box(w, y, w, { y: DEEP, skip: 'bt' }).collideBox(w, h, w);
  moulding(b, rectOutline(w, w), h - 0.65, 0.9);
  b.mat('lead').at({ y: h }, () => b.ring(4, 0, () => b.quad([w / 2 + 0.3, 0, -w / 2 - 0.3], [-w / 2 - 0.3, 0, -w / 2 - 0.3], [-t, 1.3, -t], [t, 1.3, -t])));
}

/** Height of the hill behind the retaining wall, every 10 m from z = -60; Sogukcesme street runs up there. */
const HILL: readonly number[] = [1.8, 2.8, 3.7, 4.5, 5.2, 5.7, 6.2, 6.6, 6.9, 7, 7, 6.4, 5.9];

/** The church lies up to 7 m below the street in the north: a wall holds the hill back (the terrain patch in district.json ends inside it). It is thick because the ground has one height every 4 m and climbs over a thin one. */
export function retainingWall(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const piece = (x: number, z: number, w: number, d: number, h: number): void => {
    b.mat('ashlar-rough', PALE).box(w, h - DEEP, d, { x, y: DEEP, z, skip: 'bt' }).collideBox(w, h - DEEP, d, { x, y: DEEP, z });
    b.mat('limestone', '#cdbfa3').box(w + 0.2, 0.22, d + 0.2, { x, y: h - 0.02, z });
  };
  HILL.slice(1).forEach((h, i) => {
    piece(58.6, -55 + i * 10, 4.8, 10, Math.max(h, HILL[i]!) + 0.8);
    if (b.detail) b.mat('ashlar-rough', '#c3b08f').box(0.7, h - 0.4 - DEEP, 1.1, { x: 56, y: DEEP, z: -50 + i * 10, skip: 'b' });
  });
  piece(57.2, 62, 7.6, 2.4, 6.4);
}

/** Low houses that grew round the walls: x, z, width, depth, eaves; `d` = radius of a dome. Measured on the map. */
const ANNEXES: ReadonlyArray<{ x: number; z: number; w: number; d: number; h: number; dome?: number; tint?: string }> = [
  { x: -43.4, z: -15.2, w: 13, d: 7.6, h: 7.4 }, { x: -42.5, z: -1.9, w: 11, d: 8, h: 6.8 }, { x: -42.6, z: 14.4, w: 10.4, d: 9.6, h: 7.2, dome: 3.6 }, { x: -42, z: 32.6, w: 11.2, d: 12, h: 7.6 },
  { x: 43.6, z: -37, w: 12, d: 6.8, h: 6.8 }, { x: 43.8, z: -14.4, w: 12.4, d: 14.6, h: 8 }, { x: 42.5, z: 3.2, w: 10, d: 14, h: 7.6 }, { x: 46.6, z: 15.6, w: 17, d: 9.8, h: 8.2 },
  { x: 14.8, z: 44.6, w: 14.6, d: 12.4, h: 8.4, dome: 4.6 }, { x: 25.5, z: 59, w: 21, d: 9.2, h: 8, tint: PALE },
];

export function annexes(b: ModelBuilderApi, parts: Parts): void {
  for (const a of ANNEXES) parts.at(b, { x: a.x, y: DEEP, z: a.z }, () => {
    for (let k = 0; k < 4; k++) {
      const s = k % 2 ? a.d : a.w, off = (k % 2 ? a.w : a.d) / 2, t = (k * Math.PI) / 2;
      parts.at(b, { x: -off * Math.sin(t), z: -off * Math.cos(t), ry: t }, () => wall(b, parts, { len: s, h: a.h - DEEP, deep: 0.35, mat: 'plaster-worn', tint: a.tint ?? '#d2a893', windows: row(Math.max(1, Math.round(s / 3.4)), s / Math.max(1, Math.round(s / 3.4)), 2.2 - DEEP, 1.2, 2.4) }));
    }
    const y = a.h - DEEP;
    moulding(b, rectOutline(a.w, a.d), y - 0.5, 0.7);
    b.mat('lead').at(0, y - 0.02, 0, () => b.roof('hip', a.w, a.d, a.dome ? 0.8 : 1.8, { overhang: 0.35 }));
    if (a.dome) b.at(0, y + 0.3, 0, () => leadDome(b, { r: a.dome!, alem: 1.1 }));
    b.collideBox(a.w, y, a.d);
  });
  baptistery(b, parts);
  // Skeuophylakion: the round treasury of brick, older than the church itself.
  parts.at(b, { x: 50.9, y: DEEP, z: 30.3 }, () => {
    b.mat('brick-byzantine', '#b98268').cylinder(7.8, 11.4 - DEEP, { segments: b.lod === 2 ? 8 : 28, caps: false }).collideCylinder(7.8, 12);
    if (b.lod < 2) for (const y of [4.6, 9.2]) b.mat('limestone', '#d1c3a8').cylinder(7.86, 0.4, { y, segments: 28, caps: false });
    if (b.lod < 2) b.mat('window').ring(12, 7.8, () => b.box(1, 2, 0.1, { y: 9.9, z: -0.03, skip: 'bk' }));
    b.at(0, 11.4 - DEEP, 0, () => leadDome(b, { r: 8.1, rise: 3.4, alem: 1 }));
  });
}

/** Old baptistery south of the narthex, since 1639 the tomb of two sultans: a square with cut corners under a wide dome. */
function baptistery(b: ModelBuilderApi, parts: Parts): void {
  const r = 8, side = 9.8, cut = 4.2;
  parts.at(b, { x: -54.1, y: DEEP, z: -27.3 }, () => {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, off = k % 2 ? 9 : r, len = k % 2 ? cut * 1.05 : side;
      parts.at(b, { x: -off * Math.sin(a), z: -off * Math.cos(a), ry: a }, () => wall(b, parts, { len, h: 9 - DEEP, tint: ROSE, windows: k % 2 ? [] : [...row(2, 4.4, 1.6 - DEEP, 1.4, 2.6), ...row(2, 4.4, 5.6 - DEEP, 1.3, 2.2)] }));
    }
    const rim: Vec2[] = [];
    for (const [sx, sz] of [[1, -1], [-1, -1], [-1, 1], [1, 1]] as const) { const p: Vec2[] = [[sx * r, sz * 4.9], [sx * 4.9, sz * r]]; rim.push(...(sx * sz < 0 ? p : p.reverse())); }
    moulding(b, rim.slice(), 8.4 - DEEP, 0.9);
    b.mat('lead').polygon(rim.map(([x, z]) => [x, 9 - DEEP, z] as [number, number, number]));
    b.mat('plaster', PALE).cylinder(6.6, 1.6, { y: 9 - DEEP, segments: b.lod ? 8 : 16, caps: false });
    b.at(0, 10.5 - DEEP, 0, () => leadDome(b, { r: 6.9, rise: 4.6, alem: 1.5 }));
    b.collideBox(16, 11, 16);
  });
}
