import type { Vec2, Vec3 } from '@contracts';
import { LETTERS } from '@kit/ottoman/interior-letters.ts';
import type { Palette } from '@kit/ottoman/interior-paint.ts';
import type { Look, Skin } from '@kit/ottoman/interior-skin.ts';
import { arcade, bentWall, cover, domeVerse, flutedPier, innerWall, mihrab, roundel, type CoverSpec, type Exedra } from '@kit/ottoman/interior-vaults.ts';

/**
 * Sultanahmet Mosque, 1609-1617, Sedefkâr Mehmed Ağa. Dome 23.5 m wide and 43 m high on four fluted piers of 5 m; hall 53 x 51 m with
 * galleries on three sides; four half domes; 20 000 tiles; some 260 windows (encyclopaedic). Heights of cornices are proportions.
 */
export const PALETTE: Palette = {
  ground: '#e3e2dc', line: '#2f5590', first: '#2b5aa0', second: '#b23a30', gold: '#cfa24a', band: '#23457e',
  tile: { ground: '#eef0ec', blue: '#1f4c94', turquoise: '#2796a6', red: '#bb3b2a' },
  carpet: { ground: '#9c1f26', niche: '#b32a2e', line: '#e0b067' },
  stripes: ['#ece6da', '#a8483c'],
};
const PAINTED: Look = { layer: 'vault', size: 5 }, STONE: Look = { layer: 'marble', tint: '#e2ddd0', size: 3 }, TILES: Look = { layer: 'tile', size: 2.1 }, STRIPES: Look = { layer: 'stripes' }, FRAME: Look = { layer: 'plain', tint: '#dcd6c8' };

export const X = 25.7, TOP = 14.3, GALLERY = 6.4;
const niches = (stained: boolean): Exedra[] => [{ at: -52, r: 4.5, end: 'conch', windows: 5, stained }, { at: 0, r: 4.5, reach: 12.1, end: 'flat', windows: 3, stained }, { at: 52, r: 4.5, end: 'conch', windows: 5, stained }];
export const COVER: CoverSpec = {
  s: 11.75, t: 1.8, spring: 19.2, crown: 43, drum: { windows: 28, w: 1.25, h: 2.3, sectors: 28 },
  halfDomes: ([0, 1, 2, 3] as const).map((side) => ({ side, windows: 13, exedrae: niches(side === 0) })), tympana: [],
  ceiling: TOP, walls: { x: X, z0: -X, z1: X }, domes: [-1, 1].flatMap((x) => [-1, 1].map((z) => ({ x: x * 19.9, z: z * 19.9, r: 4.6, windows: 8 }))),
  looks: { dome: { layer: 'sector' }, half: { layer: 'sector' }, pendentive: PAINTED, arch: { ...PAINTED, size: 4 }, wall: { ...PAINTED, size: 4 }, ceiling: PAINTED, stripes: STRIPES, frame: FRAME },
};

export function paint(k: Skin): void {
  cover(k, COVER);
  domeVerse(k, COVER, LETTERS.nur, 2, 4.8, '#1f3f74');
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    flutedPier(k, x * 13.7, z * 13.7, 2.5, TOP, STONE, { ...PAINTED, size: 3 });
    // Arches from the piers to the outer walls carry the corners.
    const span = { y: 0, spring: 9.4, top: TOP, wall: PAINTED, stripes: STRIPES, depth: 1.3, shade: 0.9 };
    arcade(k, [[x * 15.8, z * 13.7], [x * X, z * 13.7]], span);
    arcade(k, [[x * 13.7, z * 15.8], [x * 13.7, z * X]], span);
  }
  // Galleries on three sides.
  const g = X - 4.6, line = (a: Vec2, b: Vec2, n: number): Vec2[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  const paths = [line([-g, -g], [-g, 20], 10), line([g, -g], [g, 20], 10), line([-g, -g], [-4.4, -g], 4), line([4.4, -g], [g, -g], 4)];
  for (const p of paths) {
    arcade(k, p, { y: 0, spring: 3.9, top: GALLERY - 0.3, depth: 0.55, jamb: 0.3, wall: { ...STONE, size: 2 }, stripes: STRIPES, column: { r: 0.26, tint: '#cfd0ca' }, shade: 0.9 });
    const eye: Vec3 = [0, 5, 0], n = p.map(([x, z]): Vec2 => [x === p[1]![0] ? x - Math.sign(x) * 0.32 : x, z === p[1]![1] ? z + 0.32 : z]);
    bentWall(k, n, GALLERY - 0.3, GALLERY + 0.3, { layer: 'frieze' }, eye);
    bentWall(k, n, GALLERY + 0.3, GALLERY + 1.25, { layer: 'marble', tint: '#e9e3d4', size: [1.4, 1.9] }, eye);
  }
  for (const [x0, x1, z0, z1] of [[-X, -g, -X, 20], [g, X, -X, 20], [-g, -4.4, -X, -g], [4.4, g, -X, -g]] as const) k.slab([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [], GALLERY - 0.3, { ...PAINTED, shade: 0.5 });
  // Tiles up to the painted walls, windows in every storey.
  const bands = (to: number) => [{ ...STONE, to: 1.1 }, { ...TILES, to }, { layer: 'frieze', to: to + 0.9 }, { ...PAINTED, size: 4, to: TOP }] as const;
  const rows = (n: number, stained: boolean, gate = false) => [{ y: 1.3, n, w: 1.5, h: 2.6, stained: false, beam: true }, { y: 7.2, n, w: 1.35, h: 2.4, stained, beam: true }, { y: 10.9, n, w: 1.35, h: 2.4, stained, beam: true }].map((r, j) => ({ ...r, skip: (i: number) => gate && j < 1 && i === (n - 1) / 2 }));
  innerWall(k, [-X, -X], [-X, X], bands(9.9), rows(11, false), FRAME);
  innerWall(k, [X, X], [X, -X], bands(9.9), rows(11, false), FRAME);
  innerWall(k, [X, -X], [-X, -X], bands(9.9), rows(11, false, true), FRAME);
  innerWall(k, [-X, X], [X, X], bands(9.9), rows(11, true, true), FRAME);
  mihrab(k, X - 1.1, { w: 4.8, h: 7.6, r: 1.1, depth: 1, stone: { layer: 'marble', tint: '#f1ece0', size: 1.6 }, text: LETTERS.mihrab });
  // Names on the four piers of the dome.
  (['allah', 'muhammad', 'abuBakr', 'umar'] as const).forEach((id, i) => { const x = i % 2 ? 1 : -1, z = i < 2 ? 1 : -1, a = Math.atan2(-x, -z); roundel(k, [x * 11.75, 12.4, z * 11.75], [Math.cos(a), 0, -Math.sin(a)], 1.7, LETTERS[id]); });
  // Red carpet with rows, marble at the gate.
  k.patch(24, 24, (u, v) => [(u * 2 - 1) * (X - 0.5), 0.015, -X + 3.4 + v * (2 * X - 3.9)], { layer: 'carpet', from: [0, 9, 0], uv: (u, v) => [((1 - u * 2) * (X - 0.5)) / 1.4, (-v * (2 * X - 3.9)) / 1.25] });
  k.patch(20, 20, (u, v) => [(u * 2 - 1) * X, 0, (v * 2 - 1) * X], { ...STONE, from: [0, 9, 0] });
}
