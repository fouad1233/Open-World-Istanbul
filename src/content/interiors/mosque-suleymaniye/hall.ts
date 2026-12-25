import type { Vec2, Vec3 } from '@contracts';
import { LETTERS } from '@kit/ottoman/interior-letters.ts';
import type { Palette } from '@kit/ottoman/interior-paint.ts';
import type { Look, Skin } from '@kit/ottoman/interior-skin.ts';
import { arcade, bentWall, cover, domeVerse, innerWall, mihrab, pier, roundel, type CoverSpec } from '@kit/ottoman/interior-vaults.ts';

/**
 * Süleymaniye Mosque, 1550-1557, Mimar Sinan. Dome 26.5 m wide and 53 m high; hall 59 x 58 m; half domes on the axis, window walls on
 * great columns at the sides, five domes over each aisle; coloured glass by Sarhoş İbrahim on the side of Mecca (encyclopaedic).
 */
export const PALETTE: Palette = {
  ground: '#e4dfd3', line: '#6d5a4a', first: '#8d3a32', second: '#3f5a68', gold: '#b8924a', band: '#5b2f2a',
  tile: { ground: '#f0efe8', blue: '#22508f', turquoise: '#2e93a0', red: '#b8402e' },
  carpet: { ground: '#7a2624', niche: '#8f322c', line: '#d9b57c' },
  stripes: ['#e9e3d6', '#a5493d'],
};
const PLAIN: Look = { layer: 'plain', tint: '#dcd6c8', size: 4 }, STONE: Look = { layer: 'marble', tint: '#d6d1c5', size: [2.6, 1.8] }, STRIPES: Look = { layer: 'stripes' }, FRAME: Look = { layer: 'plain', tint: '#c7beab' };

export const X = 29.3, Z = 28.95, TOP = 19.3;
export const COVER: CoverSpec = {
  s: 13.25, t: 2, spring: 25, crown: 53, drum: { windows: 32, w: 1.2, h: 2.4, sectors: 32 },
  halfDomes: ([0, 2] as const).map((side) => ({ side, windows: 13, exedrae: [{ at: -50, r: 5.3, end: 'conch' as const, windows: 5, stained: side === 0 }, { at: 0, r: 4.9, reach: 13.6, end: 'flat' as const, windows: 3, stained: side === 0 }, { at: 50, r: 5.3, end: 'conch' as const, windows: 5, stained: side === 0 }] })),
  tympana: ([1, 3] as const).map((side) => ({ side, rows: [{ y: 21, n: 7, pitch: 3.2, w: 1.5, h: 3.4 }, { y: 26.6, n: 7, pitch: 3.1, w: 1.5, h: 3.4 }, { y: 32, n: 3, pitch: 3.4, w: 1.6, h: 3.4 }] })),
  ceiling: TOP, walls: { x: X, z0: -Z, z1: Z },
  domes: [-1, 1].flatMap((e) => ([[-21.5, 5.1], [-11, 4.1], [0, 5.1], [11, 4.1], [21.5, 5.1]] as const).map(([z, r]) => ({ x: e * 22.4, z, r, windows: 8 }))),
  looks: { dome: { layer: 'sector' }, half: { layer: 'sector', tint: '#f6f2ea' }, pendentive: { ...PLAIN, tint: '#d9cfba' }, arch: { ...STRIPES, size: [2.2, 3] }, wall: PLAIN, ceiling: PLAIN, stripes: STRIPES, frame: FRAME },
};

export function paint(k: Skin): void {
  cover(k, COVER);
  domeVerse(k, COVER, LETTERS.fatir, 1, 5.6, '#4a2624');
  // Four piers like elephants, and four columns of pink granite between them.
  const bands = [{ ...STONE, to: 8.6 }, { layer: 'frieze', to: 9.5 }, { ...STONE, to: TOP - 1 }, { layer: 'frieze', to: TOP }] as const;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    pier(k, x * 16.1, z * 16, 5.4, 5.4, bands);
    for (const [dx, dz] of [[-2.9, 0], [0, -2.9]] as const) pier(k, x * (16.1 + dx), z * (16 + dz), dx ? 0.9 : 3, dx ? 3 : 0.9, bands);
    const span = { y: 0, spring: 12.6, top: TOP, wall: PLAIN, stripes: STRIPES, depth: 1.4, shade: 0.95 };
    arcade(k, [[x * 18.8, z * 16], [x * X, z * 16]], span);
    arcade(k, [[x * 15.2, z * 4.7], [x * X, z * 4.7]], { ...span, spring: 11 });
  }
  for (const e of [-1, 1]) arcade(k, [[e * 14.6, -13.3], [e * 14.6, -4.7], [e * 14.6, 4.7], [e * 14.6, 13.3]], { y: 0, spring: 11, top: TOP, wall: PLAIN, stripes: STRIPES, depth: 1.3, jamb: 0.55, column: { r: 0.62, tint: '#c08a7c' }, shade: 1 });
  // Low galleries along the sides.
  for (const e of [-1, 1]) {
    const x = e * (X - 4), path: Vec2[] = Array.from({ length: 13 }, (_, i) => [x, -26 + i * 4]), near = path.map(([a, z]): Vec2 => [a - e * 0.32, z]), eye: Vec3 = [0, 5, 0];
    arcade(k, path, { y: 0, spring: 3.4, top: 5.5, depth: 0.55, jamb: 0.3, wall: { ...STONE, size: 2 }, stripes: STRIPES, column: { r: 0.25, tint: '#cfd0ca' }, shade: 0.9 });
    bentWall(k, near, 5.5, 6, { layer: 'frieze' }, eye);
    bentWall(k, near, 6, 6.95, { layer: 'marble', tint: '#e4decf', size: [1.4, 1.9] }, eye);
    k.slab([[Math.min(x, e * X), -Z], [Math.max(x, e * X), -Z], [Math.max(x, e * X), Z], [Math.min(x, e * X), Z]], [], 5.5, { ...PLAIN, shade: 0.55 });
  }
  const wall = [{ ...STONE, to: 5.4 }, { layer: 'frieze', to: 6 }, { ...PLAIN, to: TOP }] as const, rows = (n: number, stained: boolean) => [{ y: 1.1, n, w: 1.6, h: 2.9, beam: true, stained: false }, { y: 7.6, n, w: 1.5, h: 3.2, beam: true, stained }, { y: 13, n, w: 1.5, h: 3.2, beam: true, stained }].map((r, j) => ({ ...r, skip: (i: number) => (j < 1 && i === (n - 1) / 2) || (stained && j === 1 && Math.abs(i - 5) === 1) }));
  innerWall(k, [-X, -Z], [-X, Z], wall, rows(12, false), FRAME);
  innerWall(k, [X, Z], [X, -Z], wall, rows(12, false), FRAME);
  innerWall(k, [X, -Z], [-X, -Z], wall, rows(11, false), FRAME);
  innerWall(k, [-X, Z], [X, Z], wall, rows(11, true), FRAME);
  // Tiles only round the niche.
  const from: Vec3 = [0, 5, 0];
  for (const e of [-1, 1]) k.patch(2, 4, (u, v) => [e * (2.65 + u * 1.45), 1 + v * 5.4, Z - 0.08], { layer: 'tile', size: 1.8, from });
  mihrab(k, Z - 1.1, { w: 5, h: 8.2, r: 1.15, depth: 1, stone: { layer: 'marble', tint: '#efe9dc', size: 1.6 }, text: LETTERS.mihrab });
  for (const e of [-1, 1]) roundel(k, [e * 5.6, 8.6, Z - 0.35], [-1, 0, 0], 1.5, e < 0 ? LETTERS.muhammad : LETTERS.allah);
  k.patch(24, 24, (u, v) => [(u * 2 - 1) * (X - 0.5), 0.015, -Z + 3.4 + v * (2 * Z - 3.9)], { layer: 'carpet', from: [0, 9, 0], uv: (u, v) => [((1 - u * 2) * (X - 0.5)) / 1.5, (-v * (2 * Z - 3.9)) / 1.3] });
  k.patch(20, 20, (u, v) => [(u * 2 - 1) * X, 0, (v * 2 - 1) * Z], { ...STONE, size: 3, from: [0, 9, 0] });
}
