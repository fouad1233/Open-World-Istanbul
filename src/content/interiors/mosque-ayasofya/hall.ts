import type { Vec2, Vec3 } from '@contracts';
import { LETTERS } from '@kit/ottoman/interior-letters.ts';
import type { Palette } from '@kit/ottoman/interior-paint.ts';
import type { Look, Skin } from '@kit/ottoman/interior-skin.ts';
import { arcade, bentWall, cover, domeVerse, halfRadius, innerWall, mihrab, pier, plan, roundel, type CoverSpec } from '@kit/ottoman/interior-vaults.ts';

/**
 * Hagia Sophia, AD 537. Dome 31.2 m wide and 55.6 m above the floor on 40 ribs with 40 windows; nave 31 m wide and some 70 m long
 * between two half domes; aisles and galleries on both sides (encyclopaedic). Heights of cornices and arches are proportions.
 */
export const PALETTE: Palette = {
  ground: '#a88440', line: '#5a3d14', first: '#8a5a1c', second: '#3f5a4a', gold: '#e6bd5a', band: '#4b3a22', mosaic: true,
  tile: { ground: '#e8e6dc', blue: '#2a4f8c', turquoise: '#2f8f94', red: '#a83b2c' },
  carpet: { ground: '#126c86', niche: '#1a86a0', line: '#c9dcd8' },
  stripes: ['#cbb489', '#7f4a38'],
};
const GOLD: Look = { layer: 'vault', size: 6 }, WALL: Look = { layer: 'veneer', tint: '#e2dccf', size: [3.4, 4] }, STONE: Look = { layer: 'marble', tint: '#c9c0ae', size: 3 };
const STRIPES: Look = { layer: 'stripes' }, FRAME: Look = { layer: 'plain', tint: '#b79a5c' };

export const X = 34.5, Z0 = -33.6, Z1 = 39.6, GALLERY = 11.6;
export const COVER: CoverSpec = {
  s: 15.6, t: 2.2, spring: 24.7, crown: 55.6, drum: { windows: 40, w: 1.3, h: 2.9, sectors: 40, ribs: 40 },
  halfDomes: [
    { side: 0, windows: 5, exedrae: [{ at: -52, r: 6.2, end: 'conch', windows: 5 }, { at: 0, r: 6.2, end: 'conch', windows: 3 }, { at: 52, r: 6.2, end: 'conch', windows: 5 }] },
    { side: 2, windows: 5, exedrae: [{ at: -52, r: 6.2, end: 'conch', windows: 5 }, { at: 0, r: 6.2, reach: 15.6, end: 'flat', windows: 3 }, { at: 52, r: 6.2, end: 'conch', windows: 5 }] },
  ],
  tympana: ([1, 3] as const).map((side) => ({ side, rows: [{ y: 22.4, n: 7, pitch: 3.6, w: 1.7, h: 4 }, { y: 30.4, n: 5, pitch: 3.6, w: 1.7, h: 4.4 }] })),
  ceiling: 18.2, walls: { x: X, z0: Z0, z1: Z1 },
  looks: { dome: { layer: 'sector' }, half: { ...GOLD, layer: 'sector' }, pendentive: { ...GOLD, size: 7 }, arch: { ...GOLD, size: 5 }, wall: { layer: 'plain', tint: '#c2a566', size: 4 }, ceiling: GOLD, stripes: STRIPES, frame: FRAME },
};
const VERDE = { r: 0.55, tint: '#4b665b' }, PORPHYRY = { r: 0.5, tint: '#8a3f45' }, SMALL = { r: 0.36, tint: '#5d7468' };
const { sin, cos, PI, hypot } = Math, R = halfRadius(COVER), RAD = PI / 180;

/** The four round niches with their columns: middle and the direction they look out to, in degrees from +Z. */
const NICHES = [52, -52, 128, -128].map((deg) => {
  const end = Math.abs(deg) < 90 ? 1 : -1, a = deg * RAD;
  return { a, x: R * sin(a), z: end * 17.8 + R * cos(a) };
});
const bow = (n: { a: number; x: number; z: number }, parts: number): Vec2[] => Array.from({ length: parts + 1 }, (_, i) => { const q = n.a + (i / parts - 0.5) * PI; return [n.x + 6.2 * sin(q), n.z + 6.2 * cos(q)]; });
const straight = (x: number, n: number): Vec2[] => Array.from({ length: n + 1 }, (_, i) => [x, -15.4 + (30.8 * i) / n]);

function seraph(k: Skin, turn: number): void {
  const { s, spring } = COVER, size = 4.6, mid = 1.19;
  k.patch(8, 8, (u, v) => { const a = turn + (u - 0.5) * (size / s) * 1.9, r = s * mid + (v - 0.5) * 5.2, y = spring + Math.sqrt(Math.max(0, 2 * s * s - r * r)), q = (r - 0.12) / r; return [r * q * sin(a), y - 0.12, r * q * cos(a)]; }, { layer: 'seraph', from: [0, spring, 0], uv: (u, v) => [1 - u, v] });
}

export function paint(k: Skin): void {
  cover(k, COVER);
  domeVerse(k, COVER, LETTERS.nur, 2, 7.6, '#22372f');
  for (let q = 0; q < 4; q++) seraph(k, PI / 4 + (q * PI) / 2);

  // Two storeys of columns along the nave and round the niches.
  const lower = { y: 0, spring: 8.4, top: GALLERY, wall: WALL, stripes: { layer: 'frieze', tint: '#d8c49a' } as Look, shade: 0.8 }, upper = { y: 12.7, spring: 16, top: 18.2, wall: { layer: 'vault', size: 3 } as Look, stripes: STRIPES, depth: 0.7, jamb: 0.36, shade: 0.8 };
  const paths: Array<{ low: Vec2[]; high: Vec2[]; from: Vec3; column: typeof VERDE }> = [
    ...[-18.3, 18.3].map((x) => ({ low: straight(x, 5), high: straight(x, 7), from: [0, 9, 0] as Vec3, column: VERDE })),
    ...NICHES.map((n) => ({ low: bow(n, 3), high: bow(n, 7), from: [0, 9, 0] as Vec3, column: PORPHYRY })),
  ];
  for (const p of paths) {
    arcade(k, p.low, { ...lower, column: p.column });
    arcade(k, p.high, { ...upper, column: SMALL });
    // Cornice, floor of the gallery and its marble parapet, a hand in front of the columns.
    const near = p.low.length === 6 ? p.low.map(([x, z]): Vec2 => [x - Math.sign(x) * 0.55, z]) : bow({ ...NICHES.find((n) => hypot(n.x - (p.low[0]![0] + p.low[3]![0]) / 2, n.z - (p.low[0]![1] + p.low[3]![1]) / 2) < 1)! }, 9).map(([x, z]): Vec2 => [x - Math.sign(x) * 0.3, z - Math.sign(z) * 0.35]);
    bentWall(k, near, GALLERY - 0.35, GALLERY + 0.75, { layer: 'frieze' }, p.from);
    bentWall(k, near, GALLERY + 0.75, GALLERY + 1.75, { layer: 'marble', tint: '#d6cfbf', size: [2.2, 2] }, p.from);
  }

  // Great piers and the masonry between niches, apse and gate.
  const bands = [{ ...WALL, to: 10.9 }, { layer: 'frieze', to: 12 }, { ...WALL, to: 17.2 }, { layer: 'frieze', to: 18.2 }] as const;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    pier(k, x * 19.2, z * 17.7, 7.2, 4.6, bands);
    for (const [deg, w, d] of [[26, 1.3, 2.6], [83, 3.2, 2.4]] as const) { const a = deg * RAD; pier(k, x * (R + d / 2 - 0.15) * sin(a), z * (17.8 + (R + d / 2 - 0.15) * cos(a)), w, d, bands, { ry: x * z * a }); }
  }
  // Apse.
  const z = 17.8 + R, apse: Vec2[] = Array.from({ length: 17 }, (_, i) => { const q = (i / 16 - 0.5) * PI; return [6.2 * sin(q), z + 6.2 * cos(q)]; });
  apse.unshift([-6.2, z - 1.5]); apse.push([6.2, z - 1.5]);
  const eye: Vec3 = [0, 8, z - 6];
  bentWall(k, apse, 0, 9.4, WALL, eye); bentWall(k, apse, 9.4, 10.4, { layer: 'frieze' }, eye); bentWall(k, apse, 10.4, 17.4, WALL, eye); bentWall(k, apse, 17.4, 18.2, { layer: 'frieze' }, eye);
  for (const a of [-42, 0, 42]) { const q = a * RAD; k.window([6.1 * sin(q), 11, z + 6.1 * cos(q)], [-cos(q), 0, sin(q)], [0, 1, 0], 1.9, 5.2, { layer: 'stained', frame: FRAME, beam: true, glow: 0.8 }); }
  k.solids.push({ x: 0, z: Z1 - 0.3, w: 12, d: 1.6, h: 10 });
  for (const e of [-1, 1]) k.solids.push({ x: e * 5.4, z: Z1 - 2.6, w: 2.2, d: 4.6, h: 10, ry: e * 0.5 });
  mihrab(k, z + 4.6, { w: 4.4, h: 7.2, r: 1.15, depth: 1.1, stone: { layer: 'marble', tint: '#efe8da', size: 1.6 }, text: LETTERS.mihrab });

  // Outer walls, aisles and galleries.
  const outer = [{ ...WALL, to: 5.4 }, { layer: 'frieze', to: 6 }, { layer: 'plain', tint: '#c2a368', to: 12 }, { ...GOLD, to: 18.2 }] as const;
  const row = (n: number) => [{ y: 6.6, n, w: 1.6, h: 3.2, beam: true }, { y: 13, n, w: 1.6, h: 3.4, beam: true }];
  innerWall(k, [-X, Z0], [-X, Z1], outer, row(11), FRAME, 0.75);
  innerWall(k, [X, Z1], [X, Z0], outer, row(11), FRAME, 0.75);
  innerWall(k, [X, Z0], [-X, Z0], outer, row(12).map((r) => ({ ...r, skip: (i: number) => i > 3 && i < 8 })), FRAME, 0.75);
  innerWall(k, [-X, Z1], [X, Z1], outer, row(10).map((r) => ({ ...r, skip: (i: number) => i > 3 && i < 6 })), FRAME, 0.75);
  k.slab([[-X, Z0], [X, Z0], [X, Z1], [-X, Z1]], [plan(COVER)], GALLERY, { ...GOLD, shade: 0.6 });
  const cross = { y: 0, spring: 7.4, top: GALLERY, wall: { layer: 'plain', tint: '#b8965a', size: 4 } as Look, stripes: STRIPES, shade: 0.55 };
  for (const e of [-1, 1]) for (const zz of [-17.7, -5.1, 5.1, 17.7]) arcade(k, Math.abs(zz) > 10 ? [[e * 22.8, zz], [e * 28.6, zz], [e * X, zz]] : [[e * 18.8, zz], [e * 26.6, zz], [e * X, zz]], { ...cross, column: { r: 0.42, tint: '#a9aaa4' } });

  // Turquoise carpet turned towards Mecca; grey marble at the edge and in front of the gate.
  const w = SKEW, c = cos(w), s = sin(w);
  k.patch(28, 28, (u, v) => { const x = (u * 2 - 1) * (X - 0.9), zz = Z0 + 4.4 + v * (Z1 - 0.6 - Z0 - 4.4); return [x, 0.015, zz]; }, { layer: 'carpet', from: [0, 9, 0], uv: (u, v) => { const x = (u * 2 - 1) * (X - 0.9), zz = Z0 + 4.4 + v * (Z1 - 0.6 - Z0 - 4.4); return [-(x * c + zz * s) / 1.5, -(zz * c - x * s) / 1.3]; } });
  k.patch(24, 24, (u, v) => [(u * 2 - 1) * X, 0, Z0 + v * (Z1 - Z0)], { ...STONE, from: [0, 9, 0] });
  omphalion(k);

  // Eight boards of 7.5 m, hung in 1849; in pairs from the niche to the gate, the first of each pair on the right.
  const names = ['allah', 'muhammad', 'abuBakr', 'umar', 'uthman', 'ali', 'hasan', 'husayn'] as const;
  const spots: Array<[number, number, number]> = [[-9.2, 30.2, -0.45], [9.2, 30.2, 0.45], [-13.7, 16, -0.8], [13.7, 16, 0.8], [-13.7, -16, -2.34], [13.7, -16, 2.34], [-9.2, -30.2, -2.69], [9.2, -30.2, 2.69]];
  spots.forEach(([x, zz, a], i) => roundel(k, [x, 15.6, zz], [-cos(a), 0, sin(a)], 3.75, LETTERS[names[i]!]));
}

/** The rows look about 10 degrees further south than the church does. */
export const SKEW = 10 * RAD;
export const OMPHALION: Vec2 = [6.4, 8.2];

/** Square of coloured stone discs where the emperors were crowned; the carpet leaves it free. */
function omphalion(k: Skin): void {
  const [x, z] = OMPHALION, disc = (dx: number, dz: number, r: number, tint: string, y: number): void => { k.patch(24, 1, (u, v) => [x + dx + r * v * sin(u * 2 * PI), y, z + dz + r * v * cos(u * 2 * PI)], { layer: 'marble', tint, size: 1.4, from: [x, 9, z] }); };
  k.patch(6, 6, (u, v) => [x + (u - 0.5) * 5.8, 0.03, z + (v - 0.5) * 5.8], { layer: 'marble', tint: '#cfc9bb', size: 2, from: [x, 9, z] });
  disc(0, 0, 1.62, '#d8d2c4', 0.036); disc(0, 0, 1.5, '#7d8078', 0.042);
  const tints = ['#8a3f45', '#3f6a55', '#b08a4a', '#5d6f6a'];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, q = i % 3 === 0 ? 2.12 : 2.3; disc(q * sin(a), q * cos(a), i % 3 === 0 ? 0.52 : 0.4, tints[i % 4]!, 0.04); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) disc(a * 2.42, b * 2.42, 0.4, '#8a3f45', 0.043);
}
