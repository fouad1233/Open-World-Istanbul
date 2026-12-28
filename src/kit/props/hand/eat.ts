/** Food and drink in the hand, and what is left of it. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import * as f from '../market/food.ts';
import { sprig, pan, pudding } from '../market/dishes.ts';
import { banana, melonHalf } from '../market/produce.ts';
import { CLEAR, DRY, GLAZE, SATIN, TAU, ball, flakes, lump, onDisc, pick, sheet, skin } from '../market/shapes.ts';
import { bowl, coffeeSet, plate, PLATE_Y, teaGlass, tumbler } from '../market/tableware.ts';
import { held } from './held.ts';

const { FOOD } = f;
/** Things that are gripped round their middle stand a little below the fist. */
const low = (b: ModelBuilderApi, y: number, fn: () => void, z = 0): void => { b.at({ y: -y, z }, fn); };

/** Paper cup, printed band; `foam` = drink on top. */
export function paperCup(b: ModelBuilderApi, o: { h?: number; r?: number; color?: string; drink?: string; lid?: boolean } = {}): void {
  const { h = 0.095, r = 0.038, color = '#a8272c', drink = '#6a3a1c', lid = false } = o;
  b.mat('paper', '#fbfaf5').cylinder(r * 0.74, h, { top: r, segments: 14, caps: false }); b.mat('paper', color).cylinder(r * 0.82, h * 0.4, { y: h * 0.28, top: r * 0.93, segments: 14, caps: false });
  if (lid) b.mat(SATIN, '#f4f4f2').cylinder(r * 1.05, 0.012, { y: h - 0.006, segments: 14 }).cylinder(r * 0.86, 0.009, { y: h + 0.006, segments: 14 }); else b.mat(GLAZE, drink).cylinder(r * 0.93, 0.002, { y: h * 0.88, segments: 12 });
}
/** Plastic or glass bottle with label and cap, foot at y = 0. */
export function bottle(b: ModelBuilderApi, o: { h?: number; r?: number; drink?: string; label?: string; cap?: string } = {}): void {
  const { h = 0.2, r = 0.031, drink = '#cfe6f2', label = '#2f7ac0', cap = '#2f7ac0' } = o;
  b.mat(GLAZE, drink).lathe([[0, 0.002], [r * 0.9, 0.002], [r * 0.94, h * 0.62], [r * 0.45, h * 0.8], [0, h * 0.8]], { segments: 12, caps: false });
  b.mat('glass', CLEAR).lathe([[0, 0], [r * 0.94, 0], [r, h * 0.04], [r, h * 0.62], [r * 0.4, h * 0.86], [r * 0.4, h * 0.93]], { segments: 12, caps: false });
  b.mat(SATIN, cap).cylinder(r * 0.47, h * 0.075, { y: h * 0.925, segments: 10 }); b.mat('paper', label).cylinder(r * 1.012, h * 0.24, { y: h * 0.27, segments: 12, caps: false });
}
/** Drinks can. */
export function can(b: ModelBuilderApi, color = '#c4202c'): void {
  b.mat('steel').lathe([[0, 0], [0.024, 0], [0.032, 0.01], [0.032, 0.108], [0.026, 0.118], [0.024, 0.115], [0, 0.114]], { segments: 14, caps: false });
  b.mat(SATIN, color).cylinder(0.0323, 0.092, { y: 0.013, segments: 14, caps: false }); if (b.detail) b.mat(SATIN, '#ffffff').cylinder(0.0326, 0.016, { y: 0.052, segments: 14, caps: false }).mat('steel').box(0.012, 0.002, 0.022, { y: 0.115, z: -0.004 });
}
/** Sealed ayran cup with foil lid. */
export function ayranCup(b: ModelBuilderApi): void {
  b.mat(SATIN, '#fbfdff').cylinder(0.026, 0.1, { top: 0.036, segments: 14 }); b.mat(SATIN, '#1f6fb8').cylinder(0.0295, 0.045, { y: 0.028, top: 0.0338, segments: 14, caps: false }); b.mat('steel', '#dfe4e8').cylinder(0.039, 0.003, { y: 0.1, segments: 14 });
  if (b.detail) { b.mat(SATIN, '#ffffff').cylinder(0.0312, 0.012, { y: 0.045, top: 0.0325, segments: 14, caps: false }); }
}
/** Paper cone; `fill` draws at its mouth with the given radius. Point down, foot of the cone at y = 0. */
export function paperCone(b: ModelBuilderApi, fill?: (r: number) => void, o: { h?: number; r?: number } = {}): void {
  const { h = 0.17, r = 0.05 } = o; b.mat('paper', '#ead9b0').cylinder(0.004, h, { top: r, segments: 12, caps: false }); if (b.detail) b.mat('paper', '#d8c294').cylinder(0.003, h - 0.004, { top: r * 0.96, segments: 12, caps: false });
  if (fill) b.at(0, h * 0.86, 0, () => fill(r * 0.84));
}
/** Bread roll wrap: flat bread rolled round its filling, lower half in paper. Along y. */
export function wrap(b: ModelBuilderApi): void {
  b.mat(DRY, '#ecd0a0'); skin(b, 12, b.detail ? 6 : 2, (u, v) => { const a = u * TAU, r = 0.0265 * (1 + 0.04 * Math.sin(v * 9 + a * 2)) * (v < 0.05 ? 0.93 : 1); return [r * Math.cos(a), 0.12 - v * 0.17, r * Math.sin(a)]; }, true);
  if (b.detail) { b.mat(DRY, '#b06e2c'); flakes(b, 18, 0.017, () => { const a = b.random(0, TAU); return [0.027 * Math.cos(a), b.random(0.02, 0.11), 0.027 * Math.sin(a), Math.cos(a), 0, Math.sin(a)]; }, { tilt: 0.05 }); }
  b.at(0, 0.112, 0, () => { b.mat(SATIN, FOOD.meatRed); lump(b, 0.044, 0.018, 0.044, { rough: 0.15, seg: 8, rings: 3 }); if (b.detail) { for (const [c, n] of [['#c9773a', 9], ['#6fae35', 9], [FOOD.tomato, 7], [FOOD.onion, 7]] as const) { b.mat(SATIN, c); flakes(b, n, 0.017, onDisc(b, 0.017, () => b.random(0.009, 0.021)), { slim: 0.5, tilt: 0.7 }); } } });
  b.mat('paper', '#f7f3e6').cylinder(0.029, 0.135, { y: -0.075, top: 0.031, segments: 12 }); if (b.detail) b.mat('paper', '#c4242c').cylinder(0.0304, 0.012, { y: 0.02, top: 0.0307, segments: 12, caps: false });
}
/** Scoops of ice cream in a cone, 19 cm; point at y = -0.09. */
export function iceCream(b: ModelBuilderApi, tones: readonly string[] = ['#fff6e4', '#f3a8b8', '#a8c46a']): void {
  b.mat(SATIN, '#d99a48').cylinder(0.006, 0.12, { y: -0.09, top: 0.027, segments: 12, caps: false }).torus(0.0265, 0.003, { y: 0.026, segments: 12 });
  if (b.detail) { b.mat(SATIN, '#b87628'); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) b.tube([0, 1, 2].map((i) => { const v = 0.15 + i * 0.35, a = s * (i * 0.7) + (k * TAU) / 5; return [(0.0065 + 0.021 * v) * Math.cos(a), -0.09 + 0.12 * v, (0.0065 + 0.021 * v) * Math.sin(a)]; }) as Array<[number, number, number]>, 0.0009, { segments: 3 }); }
  for (const [i, c] of tones.slice(0, 3).entries()) { b.mat(SATIN, c); b.at({ x: [0.012, -0.012, 0.001][i]!, y: [0.026, 0.03, 0.058][i]!, z: [0.004, -0.006, 0][i]! }, () => { ball(b, 0.027, { y: 0.012, seg: 11, rings: 6 }); b.torus(0.022, 0.0055, { y: -0.004, segments: 11 }); }); }
  if (b.detail) { b.mat(DRY, '#6f9a1e'); flakes(b, 22, 0.006, () => { const a = b.random(0, TAU), q = b.random(0, 0.9); return [0.001 + 0.0275 * Math.sin(q) * Math.cos(a), 0.07 + 0.0275 * Math.cos(q), 0.0275 * Math.sin(q) * Math.sin(a), Math.sin(q) * Math.cos(a), Math.cos(q), Math.sin(q) * Math.sin(a)]; }, { slim: 0.8 }); }
}
/** Round soft bun: açma (ring) or poğaça (round with seeds). */
export function bun(b: ModelBuilderApi, ring = false): void {
  b.mat(SATIN, '#c9822e'); if (ring) b.torus(0.036, 0.021, { segments: 18 }); else { lump(b, 0.098, 0.046, 0.092, { rough: 0.015, seg: 13, rings: 5 }); }
  if (b.detail) { b.mat(DRY, ring ? '#8a4a14' : '#1f1a18'); flakes(b, ring ? 10 : 34, ring ? 0.012 : 0.0045, () => { const a = b.random(0, TAU), q = ring ? 0.036 + b.random(-0.008, 0.008) : 0.026 * Math.sqrt(b.random()); return [q * Math.cos(a), ring ? 0.0415 : 0.0462 - q * q * 7, q * Math.sin(a)]; }, { tilt: 0.12 }); }
}
/** Loaded baked potato in foil with toppings. */
export function kumpir(b: ModelBuilderApi): void {
  b.mat('chrome', '#d8dcdf'); lump(b, 0.175, 0.045, 0.115, { rough: 0.05, seg: 13, rings: 3 }); b.mat(DRY, '#a8743c').at({ y: 0.014 }, () => lump(b, 0.16, 0.042, 0.1, { rough: 0.03, seg: 13, rings: 4 }));
  b.at({ y: 0.047 }, () => { b.mat(DRY, '#f7d970'); lump(b, 0.135, 0.016, 0.078, { rough: 0.09, seg: 12, rings: 3 }); if (!b.detail) return; const at = (x: number): (() => [number, number, number]) => () => [x + b.random(-0.02, 0.02), b.random(0.011, 0.023), b.random(-0.03, 0.03)]; for (const [c, x, n] of [['#d8262c', -0.045, 26], ['#f6c322', -0.018, 26], ['#3f8a2a', 0.012, 26], ['#7a1f4a', 0.042, 26], ['#fffaf0', 0.0, 16], ['#2a1f2b', 0.03, 12]] as const) { b.mat(SATIN, c); flakes(b, n, 0.014, at(x), { slim: 0.8, tilt: 0.6 }); } });
}
/** Sesame bun burger, wet kind of Taksim if `wet`. */
export function burger(b: ModelBuilderApi, wet = true): void {
  const c = wet ? '#c4561c' : FOOD.crust; b.mat(SATIN, c).lathe([[0, 0], [0.036, 0], [0.042, 0.012], [0.04, 0.018], [0, 0.018]], { segments: 16, caps: false }); b.mat(SATIN, FOOD.meat).cylinder(0.041, 0.012, { y: 0.018, segments: 14 }); b.mat(SATIN, '#c8280f').cylinder(0.0425, 0.004, { y: 0.03, segments: 12 }); if (b.detail) b.ring(5, 0.041, () => b.at({ y: 0.012 }, () => ball(b, 0.007, { y: 0.012, squash: 1.4, seg: 5, rings: 3 }))); b.mat(SATIN, c).at({ y: 0.034 }, () => lump(b, 0.086, 0.036, 0.086, { rough: 0.01, seg: 15, rings: 5 }));
}
/** Thin filled pastry folded to a rectangle with brown spots. */
export function gozleme(b: ModelBuilderApi): void {
  for (let i = 0; i < 2; i++) b.at({ x: i * 0.012, y: i * 0.007, z: i * 0.008 }, () => { b.mat(DRY, '#e8c88c').box(0.15, 0.007, 0.1, { bevel: 0.002 }); if (b.detail) { b.mat(DRY, '#8a4a18'); flakes(b, 26, 0.013, () => [b.random(-0.068, 0.068), 0.0074, b.random(-0.044, 0.044)], { slim: 0.8, tilt: 0.05 }); } });
}
const stick = (b: ModelBuilderApi, y0: number, y1: number): void => { b.mat('wood-light').cylinder(0.0022, y1 - y0, { y: y0, segments: 4 }); };
/** Macun on a stick: twisted colours. */
export function macun(b: ModelBuilderApi): void {
  stick(b, -0.05, 0.08); const cs = ['#d81f2c', '#f2b81c', '#3a9a3c', '#7a2a8a'];
  cs.forEach((c, k) => { b.mat(SATIN, c); skin(b, 2, b.detail ? 9 : 4, (u, v) => { const a = -((k + u) / 4) * TAU + v * 7, r = 0.017 * Math.sin(Math.min(0.98, v * 0.86 + 0.12) * Math.PI) ** 0.7; return [r * Math.cos(a), 0.13 - v * 0.085, -r * Math.sin(a)]; }); });
}
/** Fried ring in syrup. */
export function halkaTatli(b: ModelBuilderApi): void {
  const nu = b.detail ? 36 : 10; b.mat(SATIN, '#b8621a'); skin(b, nu, b.detail ? 8 : 4, (u, v) => { const a = -u * TAU, t = v * TAU, k = 0.0135 * (1 + (b.detail ? 0.2 * Math.cos(t * 5) : 0)), q = 0.036 + k * Math.cos(t); return [q * Math.cos(a), 0.0145 + k * Math.sin(t), q * Math.sin(a)]; }, true);
}
/** Cube of Turkish delight dusted with sugar. */
export function lokum(b: ModelBuilderApi, color = '#e8708a'): void { b.mat(DRY, color).box(0.028, 0.024, 0.028, { bevel: 0.003 }); if (b.detail) { b.mat(DRY, '#fff8f4'); flakes(b, 26, 0.007, () => [b.random(-0.012, 0.012), 0.0243, b.random(-0.012, 0.012)], { tilt: 0.1 }); } }
/** Ball of paper or foil: sharp facets. */
function crumple(b: ModelBuilderApi, seed: number): void {
  const foil = seed % 3 === 2, seg = b.detail ? 9 : 5, rings = b.detail ? 6 : 3, dent = (i: number, j: number): number => 0.03 * (1 + 0.32 * Math.sin((i % seg) * 2.7 + j * 4.1 + seed));
  const at = (i: number, j: number): Vec3 => { const a = (i / seg) * TAU, t = (j / rings) * Math.PI, r = j % rings === 0 ? 0.026 : dent(i, j); return [r * Math.sin(t) * Math.cos(a), r * Math.cos(t), r * Math.sin(t) * Math.sin(a) - 0.01]; };
  b.mat(foil ? 'chrome' : 'paper', foil ? '#d0d4d8' : undefined);
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { if (j > 0) b.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1)); if (j < rings - 1) b.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
}
/** Fruit cut to its core. */
const core = (b: ModelBuilderApi): void => { b.mat(SATIN, '#b9142a').cylinder(0.026, 0.012, { y: 0.03, top: 0.018, segments: 9 }).cylinder(0.017, 0.012, { y: -0.03, top: 0.026, segments: 9 }); b.mat(DRY, '#f0dfae').cylinder(0.022, 0.05, { y: -0.018, top: 0.022, segments: 8 }); b.mat('wood-dark').cylinder(0.0015, 0.02, { y: 0.042, segments: 3 }); };
const disk = (b: ModelBuilderApi, fn: () => void): void => { low(b, -0.012, fn, -0.09); };

/** Food, drink and litter by item prop id. A thing on a plate lies before the fist (z = -0.09), the thumb is on the rim. */
export const EAT: PropSet = {
  simit: held('sesame ring, 15 cm', 0.1, { size: [0.15, 0.15, 0.03], color: FOOD.crust, at: [0, 0.055, 0] }, (b) => b.at({ y: 0.06, z: 0.017, rx: -Math.PI / 2 }, () => f.simitRing(b))),
  acma: held('soft ring bun', 0.08, { size: [0.11, 0.05, 0.11], color: '#c9822e' }, (b) => b.at({ y: 0.03, z: -0.02, rx: -0.9 }, () => bun(b, true))),
  pogaca: held('round cheese bun', 0.09, { size: [0.1, 0.05, 0.09], color: '#c9822e' }, (b) => b.at({ y: 0.01, z: -0.03, rx: -0.4 }, () => bun(b))),
  bread: held('loaf of white bread under the arm or in the fist', 0.25, { size: [0.1, 0.08, 0.32], color: FOOD.crust }, (b) => b.at({ y: -0.035, z: -0.05, ry: Math.PI / 2 }, () => f.loaf(b, { w: 0.34, d: 0.11, h: 0.085 }))),
  toast: held('pressed cheese toast in paper', 0.2, { size: [0.13, 0.04, 0.1], color: '#c98a3c' }, (b) => b.at({ y: -0.015, z: -0.04, rx: 0.2 }, () => { for (const y of [0, 0.021]) { b.mat(SATIN, '#cf9546').box(0.13, 0.013, 0.1, { y, bevel: 0.004 }); if (b.detail) { b.mat(DRY, '#8a4a16'); for (let i = 0; i < 6; i++) b.box(0.007, 0.0008, 0.09, { x: (i - 2.5) * 0.021, y: y + 0.013, skip: 'b' }); } } b.mat(SATIN, '#f8c84a').box(0.134, 0.007, 0.104, { y: 0.0135 }).mat(SATIN, '#b8321c').box(0.128, 0.003, 0.106, { y: 0.012 }); b.mat('paper').box(0.1, 0.04, 0.05, { y: -0.004, z: 0.04 }); })),
  'half-bread': held('half a loaf with döner, kokoreç or köfte in paper', 0.35, { size: [0.09, 0.08, 0.24], color: FOOD.crust }, (b, s) => b.at({ y: -0.03, z: -0.05, ry: -Math.PI / 2 + 0.25 }, () => { f.sandwich(b, pick(['doner', 'kokorec', 'kofte'] as const, s), 0.22); b.mat('paper', '#f7f3e6').at({ x: -0.055, y: 0.035, z: 0.004, rz: 0.04 }, () => b.box(0.11, 0.062, 0.088, { y: -0.037, round: 0.02 })); })),
  sandwich: held('sandwich with cheese and tomato', 0.25, { size: [0.09, 0.08, 0.22], color: FOOD.crust }, (b) => b.at({ y: -0.03, z: -0.04, ry: -Math.PI / 2 + 0.25 }, () => f.sandwich(b, 'cheese', 0.2))),
  'fish-sandwich': held('fish in bread, as at the Galata Bridge', 0.35, { size: [0.09, 0.08, 0.24], color: FOOD.crust }, (b) => b.at({ y: -0.03, z: -0.05, ry: -Math.PI / 2 + 0.25 }, () => f.sandwich(b, 'fish', 0.24))),
  durum: held('döner wrap in paper', 0.3, { size: [0.06, 0.2, 0.06], color: '#ecd0a0' }, (b) => b.at({ rx: -0.25 }, () => wrap(b))),
  lahmacun: held('lahmacun rolled in paper, red filling looks out', 0.2, { size: [0.05, 0.2, 0.05], color: '#a8421c' }, (b) => b.at({ rx: -0.25 }, () => { b.mat(DRY, FOOD.bread).cylinder(0.022, 0.16, { y: -0.045, top: 0.024, segments: 12, caps: false }); b.mat(SATIN, '#a93a12').cylinder(0.0205, 0.158, { y: -0.044, top: 0.0225, segments: 12 }); b.mat(DRY, '#e2b266').cylinder(0.013, 0.004, { y: 0.1145, segments: 9, caps: false }); if (b.detail) f.herbs(b, 14, 0.017, 0.1155); b.mat('paper', '#f7f3e6').cylinder(0.0245, 0.1, { y: -0.055, top: 0.0265, segments: 12 }); })),
  'pide-slice': held('slice of pide with cheese', 0.12, { size: [0.08, 0.02, 0.13], color: '#d59a3c' }, (b) => b.at({ y: 0.0, z: -0.05, ry: Math.PI / 2 }, () => b.clip([{ at: [0.05, 0, 0], normal: [1, 0, 0] }, { at: [-0.05, 0, 0], normal: [-1, 0, 0] }], () => f.pide(b, 'mince', 0.36)))),
  burger: held('small wet burger of Taksim', 0.15, { size: [0.09, 0.07, 0.09], color: '#c4561c' }, (b) => b.at({ y: -0.025, z: -0.03 }, () => burger(b))),
  gozleme: held('folded gözleme in paper', 0.2, { size: [0.15, 0.02, 0.11], color: '#e8c88c' }, (b) => b.at({ y: 0, z: -0.06 }, () => gozleme(b))),
  kumpir: held('loaded baked potato in foil', 0.5, { size: [0.18, 0.08, 0.12], color: '#c9a24a' }, (b) => b.at({ y: 0.012, z: -0.06 }, () => kumpir(b))),
  mussel: held('stuffed mussel', 0.03, { size: [0.07, 0.03, 0.04], color: '#1b1d2a' }, (b) => f.mussel(b, { y: 0.01, z: -0.025, ry: 1.2 })),
  'mussel-skewer': held('fried mussels on a stick', 0.08, { size: [0.03, 0.2, 0.03], color: '#c98a3c' }, (b) => { stick(b, -0.05, 0.19); for (let i = 0; i < 5; i++) b.at({ y: 0.035 + i * 0.029, ry: i * 1.3 }, () => { b.mat(SATIN, i % 2 ? '#c98a34' : '#b87424'); lump(b, 0.042, 0.027, 0.03, { rough: 0.16, seg: 8, rings: 3 }); }); }),
  corn: held('grilled corn cob', 0.25, { size: [0.05, 0.2, 0.05], color: '#eeb41e', at: [0, 0.07, 0] }, (b) => b.at({ x: 0.024, y: 0.075, rz: Math.PI / 2 }, () => f.corn(b, 0.19, { roast: true, husk: true }))),
  'corn-cob': held('eaten corn cob', 0.08, { size: [0.03, 0.17, 0.03], color: '#d8c08a', at: [0, 0.04, 0] }, (b) => { b.mat(DRY, '#dcc68e').cylinder(0.014, 0.17, { y: -0.04, top: 0.009, segments: 9 }); if (b.detail) { b.mat(DRY, '#b0904e'); flakes(b, 44, 0.009, () => { const a = b.random(0, TAU), v = b.random(); return [(0.0145 - v * 0.005) * Math.cos(a), -0.035 + v * 0.16, (0.0145 - v * 0.005) * Math.sin(a), Math.cos(a), 0, Math.sin(a)]; }); } }),
  'corn-cup': held('buttered corn in a paper cup', 0.2, { size: [0.08, 0.1, 0.08], color: '#f2c02c' }, (b) => low(b, 0.045, () => { paperCup(b, { h: 0.085, r: 0.041, color: '#2f8a4a', drink: '#e8a818' }); b.mat(GLAZE, '#f7c428'); for (let i = 0; i < (b.detail ? 30 : 7); i++) { const [x, , z] = onDisc(b, 0.03, 0)(); ball(b, 0.0062, { x, y: 0.08 + b.random(0, 0.01), z, seg: 5, rings: 2 }); } if (b.detail) b.mat(SATIN, '#ffffff').box(0.008, 0.07, 0.002, { x: 0.012, y: 0.075, z: 0.012, ry: 0.4 }); })),
  chestnuts: held('hot chestnuts in a paper cone', 0.15, { size: [0.1, 0.17, 0.1], color: '#5a2912' }, (b) => low(b, 0.09, () => paperCone(b, () => { for (let i = 0; i < (b.detail ? 9 : 4); i++) { const a = i * 2.4, q = i ? 0.026 : 0; f.chestnut(b, { x: q * Math.cos(a), y: 0.006 + (i < 4 ? 0.013 : 0), z: q * Math.sin(a), ry: i }); } }))),
  'paper-cone': held('paper cone of nuts', 0.12, { size: [0.09, 0.16, 0.09], color: '#a8682f' }, (b, s) => low(b, 0.09, () => paperCone(b, (r) => { const c = pick(['#b87a3c', '#e2b86a', '#e08a24'], s); b.mat(SATIN, c); lump(b, 2 * r, 0.022, 2 * r, { rough: 0.08, seg: 9, rings: 3 }); if (b.detail) for (let i = 0; i < 20; i++) { const [x, , z] = onDisc(b, r * 0.8, 0)(); b.mat(SATIN, i % 2 ? c : '#d8a058'); ball(b, 0.0075, { x, y: 0.02 - (x * x + z * z) * 9, z, seg: 5, rings: 3 }); } }))),
  'seed-bag': held('bag of sunflower seeds', 0.1, { size: [0.11, 0.17, 0.04], color: '#e0b02c' }, (b) => packet(b, '#e0b02c', '#2a2420')),
  crisps: held('packet of crisps', 0.1, { size: [0.15, 0.2, 0.06], color: '#d8262c' }, (b) => b.at({ s: 1.25 }, () => packet(b, '#d8262c', '#f7d23c'))),
  'pet-food': held('small bag of dry food for cats and dogs', 0.4, { size: [0.13, 0.2, 0.06], color: '#2f8a6a' }, (b) => b.at({ s: 1.2 }, () => packet(b, '#2f8a6a', '#f4ead0'))),
  chocolate: held('bar of chocolate, half unwrapped', 0.1, { size: [0.07, 0.15, 0.012], color: '#4a2513', at: [0, 0.03, 0] }, (b) => { b.mat(SATIN, '#c4a02c').box(0.066, 0.09, 0.011, { y: -0.045 }).mat(SATIN, '#7a1f2c').box(0.067, 0.07, 0.012, { y: -0.04 }); b.mat('chrome').box(0.068, 0.012, 0.012, { y: 0.043 }); b.mat(SATIN, FOOD.chocolate).box(0.06, 0.06, 0.006, { y: 0.05 }); if (b.detail) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.box(0.017, 0.017, 0.003, { x: ((i % 3) - 1) * 0.02, y: 0.066 + Math.floor(i / 3) * 0.021, z: s * 0.004 - 0.0, taper: 1 }); }),
  wafer: held('chocolate wafer', 0.04, { size: [0.03, 0.12, 0.012], color: '#8a4a24', at: [0, 0.02, 0] }, (b) => { b.mat(SATIN, '#c43a1c').box(0.034, 0.07, 0.014, { y: -0.04 }).mat('chrome').box(0.034, 0.008, 0.014, { y: 0.03 }); for (let i = 0; i < 4; i++) b.mat(i % 2 ? SATIN : DRY, i % 2 ? FOOD.chocolate : '#e0ae62').box(0.029, 0.045, 0.0028, { y: 0.036, z: (i - 1.5) * 0.0028 }); }),
  lokum: held('cube of Turkish delight', 0.02, { size: [0.03, 0.03, 0.03], color: '#e8708a' }, (b, s) => b.at({ z: -0.02 }, () => lokum(b, pick(['#e8708a', '#e8a83c', '#8fb050'], s)))),
  'halka-tatli': held('fried ring in syrup on paper', 0.08, { size: [0.1, 0.03, 0.1], color: '#b8621a' }, (b) => b.at({ y: 0.004, z: -0.05 }, () => { b.mat('paper').box(0.11, 0.002, 0.11, { y: -0.002, ry: 0.3 }); halkaTatli(b); })),
  macun: held('coloured macun on a stick', 0.04, { size: [0.03, 0.18, 0.03], color: '#d81f2c', at: [0, 0.04, 0] }, macun),
  'cotton-candy': held('cotton candy on a stick, 0.3 m', 0.05, { size: [0.2, 0.26, 0.2], color: '#f7a6cb', at: [0, 0.2, 0] }, (b, s) => { b.mat('wood-light').cylinder(0.004, 0.24, { y: -0.08, segments: 5 }); b.mat(DRY, pick(['#f7a6cb', '#a9d4f2'], s)); b.at({ y: 0.1 }, () => lump(b, 0.2, 0.25, 0.19, { rough: 0.05, seg: 14, rings: 7, waves: 4 })); if (b.detail) { b.mat(DRY, pick(['#fbc8de', '#cfe8f8'], s)); flakes(b, 60, 0.05, () => { const a = b.random(0, TAU), q = b.random(0.2, 1.8), k = Math.sin(q); return [0.1 * k * Math.cos(a), 0.1 + 0.25 * ((Math.cos(q) + 0.37) / 1.37), 0.095 * k * Math.sin(a), k * Math.cos(a), Math.cos(q), k * Math.sin(a)]; }, { slim: 0.35, tilt: 0.2 }); } }),
  'ice-cream': held('three scoops in a cone', 0.12, { size: [0.07, 0.19, 0.07], color: '#f3c8c0', at: [0, 0.01, 0] }, (b) => iceCream(b)),
  apple: held('red apple', 0.18, { size: [0.08, 0.08, 0.08], color: '#b9142a' }, (b) => { b.mat(GLAZE, '#bf1a2c').lathe([[0, -0.03], [0.016, -0.034], [0.034, -0.012], [0.04, 0.008], [0.033, 0.029], [0.016, 0.034], [0.004, 0.026], [0, 0.026]], { segments: 14, caps: false }); if (b.detail) { b.mat(GLAZE, '#e0a83c'); flakes(b, 26, 0.014, () => { const a = b.random(0, 1.6); return [0.0385 * Math.cos(a), b.random(-0.004, 0.02), 0.0385 * Math.sin(a), Math.cos(a), 0.1, Math.sin(a)]; }, { slim: 0.2, tilt: 0.05 }); b.mat('wood-dark').cylinder(0.0016, 0.022, { y: 0.024, segments: 4 }); } }),
  'apple-core': held('apple core', 0.03, { size: [0.05, 0.08, 0.05], color: '#e8cf9a' }, core),
  banana: held('banana', 0.15, { size: [0.04, 0.06, 0.18], color: '#f5cf32' }, (b) => b.at({ y: -0.02, rx: 0.3 }, () => banana(b))),
  'banana-peel': held('banana peel', 0.05, { size: [0.14, 0.03, 0.14], color: '#e8c43a' }, (b) => { b.mat(SATIN, '#e8c43a'); b.ring(4, 0, (_, i) => { b.mat(SATIN, i % 2 ? '#e8c43a' : '#dcb42c'); sheet(b, 2, 4, (u, v) => [(u - 0.5) * 0.034 * (1 - v * 0.6), 0.022 * Math.cos(v * 2.4) - 0.006, -0.085 * v - 0.004]); }); b.mat(SATIN, '#4a3a14').cylinder(0.006, 0.03, { y: 0.012, segments: 5 }); }),
  mandarin: held('mandarin', 0.1, { size: [0.065, 0.055, 0.065], color: '#f28a12' }, (b) => { b.mat(SATIN, '#f28514'); ball(b, 0.033, { squash: 0.84, seg: 13, rings: 7 }); if (b.detail) b.mat('hedge', '#3f7a2c').cylinder(0.004, 0.005, { y: 0.026, segments: 5 }).extrude([[0, 0], [0.012, 0.006], [0.028, 0], [0.012, -0.007]], 0.001, { y: 0.029 }); }),
  'orange-peel': held('orange peel', 0.03, { size: [0.08, 0.03, 0.08], color: '#f2901c' }, (b) => { b.mat(SATIN, '#f28c1a'); sheet(b, 4, b.detail ? 14 : 5, (u, v) => { const a = v * 9, r = 0.036 - v * 0.012; return [(r + (u - 0.5) * 0.016) * Math.cos(a), 0.012 * Math.sin(v * 3) + v * 0.022 - 0.01, (r + (u - 0.5) * 0.016) * Math.sin(a)]; }); }),
  watermelon: held('slice of watermelon', 0.3, { size: [0.2, 0.11, 0.03], color: '#e02a35', at: [0, 0.05, 0] }, (b) => b.at({ y: 0.09, z: -0.015, rx: Math.PI / 2 }, () => { const a = (r: number): Array<[number, number]> => Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI; return [r * Math.cos(t), r * Math.sin(t)]; }); b.mat(SATIN, '#24521a').extrude(a(0.11), 0.024); b.mat(SATIN, '#eaf3d2').extrude(a(0.104), 0.026, { y: -0.001, z: -0.0006 }); b.mat(SATIN, '#e22c36').extrude(a(0.096), 0.028, { y: -0.002, z: -0.0012 }); if (b.detail) { b.mat(SATIN, '#1a1210'); for (const s of [-1, 1]) flakes(b, 11, 0.01, () => { const t = b.random(0.25, 2.9), r = b.random(0.045, 0.085); return [r * Math.cos(t), s > 0 ? 0.0263 : -0.0023, r * Math.sin(t), 0, s, 0]; }, { slim: 0.55, tilt: 0.02 }); } })),
  'watermelon-rind': held('watermelon rind', 0.1, { size: [0.2, 0.05, 0.03], color: '#5a8a3a' }, (b) => b.at({ y: 0.05, z: -0.012, rx: Math.PI / 2 }, () => { const n = b.detail ? 12 : 5, arc = (r: number, back = false): Array<[number, number]> => { const p = Array.from({ length: n + 1 }, (_, i): [number, number] => [r * Math.cos((i / n) * Math.PI), r * Math.sin((i / n) * Math.PI)]); return back ? p.reverse() : p; }; b.mat(SATIN, '#24521a').extrude([...arc(0.11), ...arc(0.1, true)], 0.024); b.mat(SATIN, '#e6efc8').extrude([...arc(0.1), ...arc(0.092, true)], 0.022, { y: 0.001 }); b.mat(SATIN, '#ea8a86').extrude([...arc(0.092), ...arc(0.087, true)], 0.021, { y: 0.0015 }); })),
  'watermelon-half': held('half a watermelon on the palm', 3, { size: [0.26, 0.13, 0.26], color: '#2a5a1e', at: [0, 0.06, -0.1] }, (b) => b.at({ y: 0.14, z: -0.1 }, () => melonHalf(b))),
  cherries: held('two pairs of cherries', 0.03, { size: [0.06, 0.07, 0.03], color: '#7a0c1a', at: [0, -0.02, 0] }, (b) => { for (const [x, z] of [[-0.018, 0], [0.012, 0.012], [0.02, -0.014]] as const) { b.mat('hedge', '#4f8a34').tube([[0, 0.004, 0], [x * 0.7, -0.018, z * 0.7], [x, -0.04, z]], 0.0009, { segments: 3 }); b.mat(GLAZE, '#8a0e1e'); ball(b, 0.0115, { x, y: -0.049, z, seg: 9, rings: 5 }); } }),
  cucumber: held('peeled salted cucumber', 0.12, { size: [0.035, 0.17, 0.035], color: '#a9cf6d', at: [0, 0.04, 0] }, (b) => { b.mat(SATIN, '#cfe49a').cylinder(0.0155, 0.12, { y: 0, top: 0.012, segments: 10 }); b.mat(SATIN, '#2f7a24').cylinder(0.0165, 0.05, { y: -0.045, segments: 10 }); if (b.detail) { b.mat(SATIN, '#5f9a3a'); for (let i = 0; i < 4; i++) b.at({ ry: i * 1.57 }, () => b.box(0.004, 0.11, 0.002, { y: 0.004, z: -0.0148, skip: 'k' })); b.mat(DRY, '#ffffff'); flakes(b, 30, 0.003, () => { const a = b.random(0, TAU); return [0.0155 * Math.cos(a), b.random(0.01, 0.11), 0.0155 * Math.sin(a), Math.cos(a), 0, Math.sin(a)]; }); } }),
  cheese: held('wedge of white cheese in paper', 0.25, { size: [0.11, 0.05, 0.08], color: FOOD.cheese }, (b) => b.at({ y: -0.01, z: -0.04 }, () => { b.mat('paper').box(0.15, 0.002, 0.12, { ry: 0.2 }); b.mat(DRY, FOOD.cheese).box(0.1, 0.045, 0.07, { y: 0.002, bevel: 0.004 }); if (b.detail) { b.mat(DRY, '#e2d3a4'); flakes(b, 14, 0.006, () => [b.random(-0.045, 0.045), b.random(0.008, 0.042), -0.0353, 0, 0, -1], { tilt: 0.05 }); } })),
  olives: held('small tub of olives', 0.25, { size: [0.1, 0.05, 0.1], color: '#2a1c2a' }, (b) => b.at({ y: 0.004, z: -0.05 }, () => { b.mat('glass', CLEAR).cylinder(0.04, 0.045, { top: 0.05, segments: 14, caps: false }); b.mat(GLAZE, '#1c131f').cylinder(0.038, 0.034, { y: 0.002, top: 0.045, segments: 12 }); for (let i = 0; i < (b.detail ? 26 : 8); i++) { const [x, , z] = onDisc(b, 0.038, 0)(); b.mat(GLAZE, pick(['#2a1b2a', '#3a2436', '#6a7428'], i)); ball(b, 0.0088, { x, y: 0.037 + b.random(0, 0.008), z, squash: 0.85, seg: 6, rings: 3 }); } })),
  yoghurt: held('clay pot of yoghurt', 0.3, { size: [0.11, 0.06, 0.11], color: '#fffdf6' }, (b) => b.at({ y: 0.004, z: -0.05 }, () => bowl(b, 0.055, 0.055, { color: '#a8563a', fill: '#fffdf4', full: 0.86 }))),
  tea: held('glass of tea, held at the rim', 0.12, { size: [0.06, 0.09, 0.06], color: '#a33a0c' }, (b) => low(b, 0.06, () => teaGlass(b))),
  'coffee-cup': held('Turkish coffee with its saucer', 0.2, { size: [0.12, 0.06, 0.12], color: '#f7f5ef' }, (b) => b.at({ y: 0.004, z: -0.055 }, () => coffeeSet(b))),
  'paper-cup': held('paper cup of tea or coffee', 0.25, { size: [0.08, 0.1, 0.08], color: '#a8272c' }, (b, s) => low(b, 0.05, () => paperCup(b, { color: pick(['#a8272c', '#2f5f4a', '#4a3324'], s), drink: s % 2 ? '#a33a0c' : '#5a3319' }))),
  mug: held('mug of filter coffee', 0.35, { size: [0.09, 0.1, 0.12], color: '#2f5f8a' }, (b, s) => low(b, 0.045, () => { b.mat(GLAZE, pick(['#2f5f8a', '#c4402c', '#f2ead8'], s)).lathe([[0, 0], [0.036, 0], [0.04, 0.006], [0.04, 0.092], [0.0365, 0.092], [0.0365, 0.075], [0, 0.075]], { segments: 16, caps: false }).tube([[0, 0.075, 0.038], [0, 0.074, 0.066], [0, 0.024, 0.066], [0, 0.022, 0.038]], 0.0052, { segments: 6, elbow: 0.014 }); b.mat(SATIN, '#5a3319').cylinder(0.0364, 0.001, { y: 0.0765, segments: 14 }); }, -0.05)),
  ayran: held('sealed cup of ayran', 0.25, { size: [0.08, 0.1, 0.08], color: '#fbfdff' }, (b) => low(b, 0.05, () => ayranCup(b))),
  glass: held('glass of pickle juice, şalgam or lemonade', 0.3, { size: [0.065, 0.12, 0.065], color: '#c22a48' }, (b, s) => low(b, 0.06, () => tumbler(b, { drink: pick(['#c22a48', '#8f1540', '#f2df7a'], s) }))),
  'juice-cup': held('clear cup of fresh juice with a straw', 0.35, { size: [0.08, 0.2, 0.08], color: '#f08a12', at: [0, 0.02, 0] }, (b, s) => low(b, 0.065, () => { tumbler(b, { r: 0.04, h: 0.13, level: 0.88, drink: pick(['#f28c14', '#a8102a', '#f4d84a'], s), straw: '#f4f4f0' }); b.mat('glass', CLEAR).dome(0.042, { y: 0.13, rise: 0.02, segments: 12 }); })),
  'water-glass': held('glass of water, or of rakı, which turns white with it', 0.3, { size: [0.065, 0.12, 0.065], color: '#e8eeee' }, (b) => low(b, 0.06, () => tumbler(b, { drink: '#e8eeee' }))),
  'beer-glass': held('glass of beer', 0.3, { size: [0.065, 0.12, 0.065], color: '#dc9a24' }, (b) => low(b, 0.06, () => tumbler(b, { drink: '#dc9a24' }))),
  boza: held('glass of boza with cinnamon and roasted chickpeas', 0.3, { size: [0.075, 0.1, 0.075], color: '#ecd79a' }, (b) => low(b, 0.05, () => { tumbler(b, { r: 0.037, h: 0.1, drink: '#edd99c', level: 0.92 }); b.mat(DRY, '#9a5424'); flakes(b, b.detail ? 26 : 5, 0.006, onDisc(b, 0.026, 0.0925), { tilt: 0.05 }); b.mat(SATIN, '#e2b25e'); for (let i = 0; i < 6; i++) { const [x, , z] = onDisc(b, 0.022, 0)(); ball(b, 0.0048, { x, y: 0.0945, z, seg: 5, rings: 3 }); } })),
  salep: held('cup of hot salep with cinnamon', 0.3, { size: [0.09, 0.09, 0.09], color: '#fbf6ea' }, (b) => low(b, 0.045, () => { paperCup(b, { h: 0.09, r: 0.041, color: '#c8a24a', drink: '#fbf3df' }); if (b.detail) { b.mat(DRY, '#8f4a1c'); flakes(b, 34, 0.007, onDisc(b, 0.027, 0.0815), { tilt: 0.04 }); } })),
  'water-bottle': held('half litre of water', 0.52, { size: [0.065, 0.2, 0.065], color: '#cfe6f2' }, (b) => low(b, 0.1, () => bottle(b))),
  'soda-bottle': held('green glass bottle of mineral water or soda', 0.4, { size: [0.055, 0.19, 0.055], color: '#2f7a4a' }, (b, s) => low(b, 0.08, () => bottle(b, { h: 0.19, r: 0.027, drink: pick(['#2f8a50', '#6a3414', '#f0a02c'], s), label: '#f4f0e0', cap: '#c9ccd0' }))),
  can: held('drinks can', 0.33, { size: [0.066, 0.12, 0.066], color: '#c4202c' }, (b, s) => low(b, 0.058, () => can(b, pick(['#c4202c', '#1f4f9a', '#e88a1c'], s)))),
  'plastic-cup': held('empty plastic cup', 0.01, { size: [0.075, 0.1, 0.075], color: '#eef2f4' }, (b) => low(b, 0.05, () => b.mat(SATIN, '#f0f4f6').lathe([[0, 0], [0.025, 0], [0.036, 0.1], [0.038, 0.101], [0.035, 0.099], [0.024, 0.004], [0, 0.004]], { segments: 12, caps: false }))),
  'crumpled-paper': held('crumpled paper or foil', 0.01, { size: [0.07, 0.05, 0.06], color: '#efe9da' }, (b, s) => crumple(b, s)),
  'food-tray': held('empty foam tray with a plastic fork', 0.02, { size: [0.18, 0.03, 0.13], color: '#f2f2ee' }, (b) => disk(b, () => { b.mat(SATIN, '#f4f4f0').box(0.18, 0.004, 0.13).box(0.18, 0.026, 0.004, { z: -0.064 }).box(0.18, 0.026, 0.004, { z: 0.064 }).box(0.004, 0.026, 0.13, { x: -0.089 }).box(0.004, 0.026, 0.13, { x: 0.089 }); b.mat(SATIN, '#b8421c'); flakes(b, b.detail ? 14 : 3, 0.018, () => [b.random(-0.07, 0.07), 0.0045, b.random(-0.045, 0.045)], { tilt: 0.02 }); b.mat(SATIN, '#ffffff').box(0.12, 0.002, 0.006, { y: 0.014, ry: 0.5 }).box(0.03, 0.002, 0.018, { x: -0.06, y: 0.014, z: 0.034, ry: 0.5 }); })),
  skewer: held('bare wooden stick', 0.01, { size: [0.006, 0.22, 0.006], color: '#d9b27c', at: [0, 0.05, 0] }, (b) => stick(b, -0.06, 0.16)),
  plate: held('plate of home cooking', 0.7, { size: [0.26, 0.05, 0.26], color: '#c9a070', at: [0, 0.03, -0.1] }, (b, s) => b.at({ y: 0.008, z: -0.11 }, () => { plate(b, 0.125, { line: '#1f5fa8' }); b.at(0, PLATE_Y, 0, () => { b.at({ x: -0.045, z: -0.01 }, () => f.rice(b, 0.04, 0.032)); b.at({ x: 0.04, z: 0.022, ry: 0.3 }, () => { if (s % 2) f.borek(b, 0.085, 0.065); else for (let i = 0; i < 4; i++) f.kofte(b, { x: (i % 2) * 0.05 - 0.025, z: Math.floor(i / 2) * 0.036 - 0.02, ry: 1.2 }); }); b.at({ x: 0.03, z: -0.06 }, () => f.onionSalad(b, 0.027)); b.at({ x: -0.02, z: 0.07 }, () => sprig(b)); }); })),
  'pan-dish': held('copper pan with eggs and tomato', 0.8, { size: [0.3, 0.05, 0.22], color: '#d8602a', at: [0, 0.03, -0.11] }, (b, s) => b.at({ y: 0.008, z: -0.12 }, () => pan(b, (r) => { b.mat(SATIN, '#dd5a1e'); lump(b, 2 * r, 0.011, 2 * r, { rough: 0.03, seg: 16, rings: 3 }); if (b.detail) for (const [c, n] of [['#ffd35a', 40], ['#fff0b8', 22], [FOOD.tomato, 30], ['#4f9a28', 28]] as const) { b.mat(SATIN, c); flakes(b, n, 0.02, onDisc(b, r * 0.86, 0.0115), { slim: 0.7, tilt: 0.25 }); } if (s % 2) for (const x of [-0.035, 0.035]) b.at(0, 0.009, 0, () => f.friedEgg(b, { x })); }))),
  'soup-bowl': held('bowl of soup with butter and mint', 0.5, { size: [0.16, 0.06, 0.16], color: '#e39a22', at: [0, 0.03, -0.08] }, (b) => b.at({ y: 0.005, z: -0.085 }, () => { bowl(b, 0.078, 0.055, { fill: '#e39a22' }); if (b.detail) { b.mat(SATIN, '#b8330c'); flakes(b, 14, 0.022, onDisc(b, 0.04, 0.044), { slim: 0.3, tilt: 0.02 }); f.herbs(b, 14, 0.05, 0.0444, { color: '#3a6a2c' }); } })),
  'pudding-bowl': held('oven rice pudding in clay', 0.3, { size: [0.11, 0.045, 0.11], color: '#f7e6bd', at: [0, 0.02, -0.06] }, (b) => b.at({ y: 0.005, z: -0.06 }, () => pudding(b))),
  baklava: held('three pieces of baklava on a small plate', 0.2, { size: [0.15, 0.04, 0.15], color: '#b8741c', at: [0, 0.02, -0.07] }, (b) => b.at({ y: 0.005, z: -0.075 }, () => { plate(b, 0.075, { color: '#fbfaf6', line: '#c9a24a' }); b.at(0, PLATE_Y, 0, () => f.baklava(b, 3, { cols: 2 })); })),
};

/** Foil packet: bag with crimped ends and a round picture. */
function packet(b: ModelBuilderApi, color: string, spot: string): void {
  b.mat(SATIN, color); for (const s of [1, -1]) b.at({ ry: s > 0 ? 0 : Math.PI }, () => skin(b, b.detail ? 6 : 2, b.detail ? 6 : 2, (u, v) => { const k = Math.sin(u * Math.PI) * Math.sin(v * Math.PI); return [(u - 0.5) * 0.11, 0.085 - v * 0.17, -0.021 * k ** 0.6]; }));
  b.mat('chrome', color); for (const y of [0.083, -0.094]) b.box(0.11, 0.011, 0.002, { y });
  if (b.detail) b.at({ z: -0.0205, rx: -Math.PI / 2 }, () => b.mat(SATIN, spot).cylinder(0.031, 0.0018, { segments: 14 }));
}
