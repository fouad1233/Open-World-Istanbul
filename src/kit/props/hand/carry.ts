/** Bags, presents, instruments, toys and other things people carry through the city. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { fish } from '../market/food.ts';
import { evilEye, cezve as pot, frontPage } from '../market/goods.ts';
import { pick, SATIN, GLAZE, DRY, TAU, ball, flakes, sheet, skin } from '../market/shapes.ts';
import { shade } from '../market/produce.ts';
import { blossom } from '../market/stalls.ts';
import { hangingTeaTray } from '../market/tableware.ts';
import { held } from './held.ts';

/** Bag that hangs from the fist by two loops: paper or thin plastic. */
export function shoppingBag(b: ModelBuilderApi, o: { w?: number; h?: number; d?: number; color?: string; plastic?: boolean; full?: boolean } = {}): void {
  const { w = 0.3, h = 0.36, d = 0.12, color = '#d8b888', plastic = false, full = false } = o, top = -0.16;
  b.mat(plastic ? SATIN : 'paper', color);
  if (plastic) skin(b, 12, b.detail ? 5 : 2, (u, v) => { const a = u * TAU, k = 0.62 + 0.38 * Math.sin(Math.min(1, v * 1.5) * 1.57), e = v > 0.98 ? 0.55 : 1; return [(w / 2) * k * e * Math.cos(a) * (1 + 0.05 * Math.sin(a * 5 + v * 6)), top - v * h, (d / 2) * k * e * Math.sin(a) * (1 + 0.08 * Math.cos(a * 4 + v * 9))]; }, true); else { b.box(w, h, d, { y: top - h, skip: 't' }); b.mat('paper', shade(color, 0.72)).box(w - 0.01, 0.002, d - 0.01, { y: top - 0.012 }); b.mat(SATIN, shade(color, 0.6)).box(w * 0.5, h * 0.24, 0.001, { y: top - h * 0.62, z: -d / 2 - 0.0006, skip: 'k' }); }
  b.mat(plastic ? SATIN : 'fabric', plastic ? color : '#5a4030'); for (const s of [-1, 1]) b.tube([[-w * 0.24, top - 0.005, s * d * (plastic ? 0.2 : 0.42)], [-0.03, -0.01, s * 0.006], [0.03, -0.01, s * 0.006], [w * 0.24, top - 0.005, s * d * (plastic ? 0.2 : 0.42)]], plastic ? 0.007 : 0.003, { segments: 4, elbow: 0.02 });
  if (full) { b.mat('hedge', '#4a8a34'); b.at({ x: -0.05, y: top - 0.02 }, () => ball(b, 0.055, { y: 0.02, squash: 1.1, seg: 7, rings: 4 })); b.at({ x: 0.06, y: top - 0.06, rz: -0.14 }, () => { b.mat(SATIN, '#b5651d').cylinder(0.034, 0.2, { segments: 9 }); ball(b, 0.034, { y: 0.2, seg: 9, rings: 4 }); }); }
}

/** Umbrella over the head: the fist holds the handle, the roof is 0.75 m above it. */
export function umbrella(b: ModelBuilderApi, o: { color?: string; r?: number } = {}): void {
  const { color = '#23262c', r = 0.5 } = o, n = 8, y = 0.72, at = (k: number, v: number): Vec3 => { const a = (k * TAU) / n; return [r * v * Math.cos(a), y + 0.2 * (1 - v ** 2), r * v * Math.sin(a)]; };
  b.mat('chrome').cylinder(0.0055, y + 0.24, { y: -0.02, segments: 6 }); b.mat('black').tube([[0, 0.05, 0], [0, -0.07, 0], [0, -0.095, 0.022], [0, -0.075, 0.045]], 0.011, { segments: 6, elbow: 0.02 });
  for (let k = 0; k < n; k++) {
    b.mat('fabric', k % 2 ? color : shade(color, 1.14));
    sheet(b, b.detail ? 3 : 1, b.detail ? 4 : 2, (u, v) => { const p = at(k, v), q = at(k + 1, v), t = 1 - u, dip = 0.05 * Math.sin(t * Math.PI) * v ** 2; return [p[0] + (q[0] - p[0]) * t * 1, p[1] + (q[1] - p[1]) * t - dip * 0.4, p[2] + (q[2] - p[2]) * t]; });
    if (b.detail) { const q = at(k, 0.55), e = at(k, 0.98); b.mat('chrome').tube([[0, y - 0.05, 0], [q[0], q[1] - 0.008, q[2]], [e[0], e[1] - 0.006, e[2]]], 0.0016, { segments: 3 }); }
  }
}
/** Folded umbrella hanging down along the leg. */
export function closedUmbrella(b: ModelBuilderApi, color = '#23262c'): void {
  b.mat('fabric', color).lathe([[0.006, -0.74], [0.012, -0.73], [0.036, -0.35], [0.03, -0.14], [0.012, -0.1]], { segments: 8, flat: true, caps: false }); b.mat('chrome').cylinder(0.005, 0.8, { y: -0.8, segments: 5 }); b.mat('wood-dark').tube([[0, -0.12, 0], [0, 0.0, 0], [0, 0.03, 0.025], [0, 0.0, 0.05]], 0.011, { segments: 6, elbow: 0.025 });
}

/** Suitcase on wheels with its pull-out handle in the fist; it stands on the ground 0.95 m below. */
export function suitcase(b: ModelBuilderApi, color = '#2f5f7a'): void {
  const y = -0.95; b.mat(SATIN, color).box(0.42, 0.6, 0.25, { y: y + 0.05, z: 0.08, round: 0.035 }); if (b.detail) { b.mat(SATIN, shade(color, 0.75)); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box(0.018, 0.5, 0.004, { x: (i - 2) * 0.075, y: y + 0.1, z: 0.08 + s * 0.126 }); b.mat('black').box(0.16, 0.02, 0.03, { y: y + 0.655, z: 0.08, round: 0.008 }); }
  b.mat('steel'); for (const x of [-0.09, 0.09]) b.box(0.013, 0.32, 0.013, { x, y: y + 0.63, z: 0.02 }); b.mat('black').box(0.2, 0.028, 0.028, { y: -0.014, z: 0.005, round: 0.01 }); b.box(0.01, 0.01, 0.02, { y: -0.03, z: 0.012 });
  b.mat('rubber'); for (const x of [-0.17, 0.17]) for (const z of [-0.01, 0.17]) b.at({ x, y: y + 0.028, z, rz: Math.PI / 2 }, () => b.cylinder(0.028, 0.02, { y: -0.01, segments: 9 }));
}

/** Bunch of flowers in paper; the fist holds the stems. */
export function bouquet(b: ModelBuilderApi, o: { kind?: 'rose' | 'tulip' | 'daisy' | 'carnation'; colors?: readonly string[]; n?: number; paper?: string } = {}): void {
  const { kind = 'rose', colors = ['#c8142c'], n = 9, paper } = o;
  if (paper) { b.mat('paper', paper); sheet(b, 10, 2, (u, v) => { const a = u * 5.6 + 0.35, r = 0.105 - v * 0.085; return [r * Math.sin(a), 0.19 - v * 0.24 + 0.014 * Math.sin(u * 22) * (1 - v), r * Math.cos(a)]; }); b.mat('fabric', '#c8283c').torus(0.024, 0.005, { y: -0.006, segments: 10 }); }
  for (let i = 0; i < n; i++) { const a = i * 2.4, r = n === 1 ? 0 : 0.082 * Math.sqrt((i + 0.4) / n), x = r * Math.cos(a), z = r * Math.sin(a), y = 0.25 - r * 0.7; b.mat('hedge', '#3a7a30').tube([[x * -0.2, -0.12, z * -0.2], [x, y, z]], 0.0024, { segments: 3 }); b.at({ x, y, z, rz: -x * 4, rx: z * 4 }, () => blossom(b, kind, pick(colors, i), i)); if (b.detail) { b.mat(SATIN, '#3f8a34'); flakes(b, 3, 0.05, () => [x * 0.9 + b.random(-0.02, 0.02), y - b.random(0.03, 0.08), z * 0.9 + b.random(-0.02, 0.02), x * 6, 0.6, z * 6], { slim: 0.4 }); } }
}

/** Balloon on its string; `fly` metres above the fist. */
export function balloon(b: ModelBuilderApi, color = '#e21f2c', fly = 0.95): void {
  b.mat('white').tube([[0, -0.04, 0], [0.012, fly * 0.5, 0.01], [0, fly - 0.16, 0]], 0.0014, { segments: 3 }); b.mat(GLAZE, color).lathe([[0.012, fly - 0.165], [0.005, fly - 0.15], [0.07, fly - 0.09], [0.128, fly + 0.03], [0.125, fly + 0.1], [0.075, fly + 0.165], [0, fly + 0.18]], { segments: 16, caps: false });
}

/** Flag of Türkiye or of any colour on a stick, 0.45 m wide, waving to +x. */
export function handFlag(b: ModelBuilderApi, o: { color?: string; crescent?: boolean } = {}): void {
  const { color = '#e30a17', crescent = true } = o, w = 0.45, h = 0.3, y = 0.32, wave = (x: number): number => 0.022 * Math.sin(x * 15) * Math.min(1, x * 6);
  b.mat('wood-light').cylinder(0.006, 0.78, { y: -0.12, segments: 6 }); b.mat('gold').sphere(0.011, { y: 0.655, segments: 7 });
  b.mat('fabric', color); sheet(b, b.detail ? 10 : 3, 1, (u, v) => [u * w, y + (1 - v) * h, wave(u * w)]);
  if (!crescent || !b.detail) return;
  // White sickle and star on both sides, laid over the wave.
  const R = h * 0.25, c = h * 0.5, moon: Array<readonly [number, number, number, number]> = [];
  for (let i = 0; i < 14; i++) { const edge = (k: number): [number, number, number, number] => { const a = 0.66 + (k / 14) * (TAU - 1.32), px = c + R * Math.cos(a), py = R * Math.sin(a), q = h * 0.2, dx = px - (c + h * 0.0625), l = Math.hypot(dx, py) || 1; return [px, py, c + h * 0.0625 + (dx / l) * Math.min(q, l), (py / l) * Math.min(q, l)]; }, p = edge(i), n = edge(i + 1); moon.push([p[0], p[1], p[2], p[3]], [n[0], n[1], n[2], n[3]]); }
  b.mat('fabric', '#ffffff');
  for (const s of [-1, 1]) {
    const v = (x: number, q: number): Vec3 => [x, y + h / 2 + q, wave(x) + s * 0.003];
    for (let i = 0; i < moon.length; i += 2) { const p = moon[i]!, n = moon[i + 1]!, q: [Vec3, Vec3, Vec3, Vec3] = [v(p[0], p[1]), v(n[0], n[1]), v(n[2], n[3]), v(p[2], p[3])]; if (s > 0) b.quad(...q); else b.quad(q[3], q[2], q[1], q[0]); }
    const m = c + h * 0.355, star = Array.from({ length: 10 }, (_, i): Vec3 => { const a = Math.PI + (i * Math.PI) / 5, r = i % 2 ? h * 0.048 : h * 0.125; return v(m + r * Math.cos(a), r * Math.sin(a)); }), mid = v(m, 0);
    for (let i = 0; i < 10; i++) { const p = star[i]!, n = star[(i + 1) % 10]!; if (s > 0) b.tri(mid, p, n); else b.tri(mid, n, p); }
  }
}

/** String of 33 beads with tassel, over the fingers. */
export function prayerBeads(b: ModelBuilderApi, color = '#c8741c'): void {
  const n = b.detail ? 33 : 12; b.mat(GLAZE, color);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ball(b, i % 11 === 0 ? 0.0032 : 0.0052, { x: 0.004 * Math.sin(a * 2), y: -0.052 + 0.058 * Math.cos(a), z: 0.027 * Math.sin(a), seg: 6, rings: 4 }); }
  b.mat('chrome').cylinder(0.003, 0.018, { y: -0.13, segments: 6 }); b.mat('chrome', '#c9ccd0'); for (let i = 0; i < 6; i++) b.at({ y: -0.13, rx: 0.12 * Math.sin(i), rz: 0.12 * Math.cos(i) }, () => b.box(0.0014, 0.032, 0.0014, { y: -0.032 }));
}

/** Long-necked lute (bağlama), neck in the left hand at the origin; body to -x and below, strings to the front. */
export function saz(b: ModelBuilderApi): void {
  b.at({ rz: -0.35 }, () => {
    b.at({ x: -0.62 }, () => { b.mat('wood-dark', '#6a3a1c'); b.at({ rz: Math.PI / 2 }, () => { const half = (v: number): number => 0.115 * Math.sin(Math.min(1, v * 1.7) * 1.57) ** 0.8 * (1 - Math.max(0, v - 0.45) ** 1.5 * 1.95); skin(b, b.detail ? 9 : 5, b.detail ? 10 : 4, (u, v) => { const a = u * Math.PI, r = Math.max(0.014, half(v)); return [r * Math.cos(a), -0.19 + v * 0.4 - 0.0, 0.012 + 0.95 * r * Math.sin(a)]; }); skin(b, b.detail ? 9 : 5, b.detail ? 10 : 4, (u, v) => { const a = (1 - u) * Math.PI, r = Math.max(0.014, half(v)); return [r * Math.cos(a), -0.19 + v * 0.4, 0.012 + 0.95 * r * Math.sin(a)]; });
      b.mat('wood-light', '#d8a860'); skin(b, 2, b.detail ? 10 : 4, (u, v) => [(u - 0.5) * 2 * Math.max(0.014, half(1 - v)), 0.21 - v * 0.4, 0.011]); if (b.detail) { b.mat('wood-dark').box(0.05, 0.007, 0.01, { y: -0.11, z: 0.006 }); b.at({ y: 0.03, z: 0.0105, rx: -Math.PI / 2 }, () => b.mat('black').cylinder(0.011, 0.001, { segments: 9 })); } }); });
    b.mat('wood-dark', '#8a5a34').box(0.62, 0.026, 0.02, { x: -0.13, y: -0.013, z: 0.01 }); b.at({ x: 0.17, z: 0.01, ry: 0.12 }, () => b.box(0.12, 0.03, 0.018, { x: 0.06, y: -0.015 }));
    b.mat('wood-dark', '#3a2214'); for (let i = 0; i < 6; i++) b.at({ x: 0.2 + (i % 3) * 0.035, z: 0.004, y: i < 3 ? 0.012 : -0.012, rx: i < 3 ? 0 : Math.PI }, () => b.cylinder(0.0045, 0.03, { segments: 5 }));
    if (b.detail) { b.mat('steel'); for (let i = 0; i < 3; i++) b.box(0.9, 0.0008, 0.0008, { x: -0.28, y: (i - 1) * 0.007, z: -0.002 }); b.mat('white', '#e8dfc8'); for (let i = 0; i < 12; i++) b.box(0.002, 0.027, 0.0225, { x: 0.13 - i * 0.043 * (1 - i * 0.02), y: -0.0135, z: 0.0095 }); }
  });
}
/** Goblet drum under the arm, skin to the front. */
export function darbuka(b: ModelBuilderApi): void {
  b.at({ y: -0.06, rx: -Math.PI / 2, z: 0.2 }, () => { b.mat('brass', '#c9a24a').lathe([[0.095, 0], [0.055, 0.12], [0.055, 0.2], [0.115, 0.3], [0.12, 0.41]], { segments: 20, caps: false }); b.mat('chrome').cylinder(0.126, 0.022, { y: 0.4, segments: 20 }); b.mat(SATIN, '#f7f4ea').cylinder(0.112, 0.003, { y: 0.4215, segments: 20 }); if (b.detail) { b.mat('gold'); b.ring(9, 0.092, () => b.at({ y: 0.255, rx: 0.52 }, () => b.box(0.02, 0.05, 0.005))); b.mat('chrome'); b.ring(6, 0.127, () => b.box(0.01, 0.045, 0.008, { y: 0.375 })); } });
}

/** Football, 22 cm: black patches on white. */
export function football(b: ModelBuilderApi, r = 0.11): void {
  b.mat(GLAZE, '#f6f6f2'); ball(b, r, { seg: 18, rings: 10 }); if (!b.detail) return;
  b.mat(GLAZE, '#17181b'); const g = (1 + Math.sqrt(5)) / 2;
  for (const [x, y, z] of [[0, 1, g], [0, 1, -g], [0, -1, g], [0, -1, -g], [1, g, 0], [1, -g, 0], [-1, g, 0], [-1, -g, 0], [g, 0, 1], [g, 0, -1], [-g, 0, 1], [-g, 0, -1]] as const) { const l = Math.hypot(x, y, z), n: Vec3 = [x / l, y / l, z / l], e: Vec3 = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0], el = Math.hypot(...e), a: Vec3 = [e[0] / el, e[1] / el, e[2] / el], c: Vec3 = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], p = Array.from({ length: 10 }, (_, i): Vec3 => { const t = (i * TAU) / 10, k = i % 2 ? 0.291 : 0.36, q: Vec3 = [n[0] + k * (a[0] * Math.cos(t) + c[0] * Math.sin(t)), n[1] + k * (a[1] * Math.cos(t) + c[1] * Math.sin(t)), n[2] + k * (a[2] * Math.cos(t) + c[2] * Math.sin(t))], m = (r * 1.006) / Math.hypot(...q); return [q[0] * m, q[1] * m, q[2] * m]; }), mid: Vec3 = [n[0] * r * 1.01, n[1] * r * 1.01, n[2] * r * 1.01]; for (let i = 0; i < 10; i++) b.tri(mid, p[i]!, p[(i + 1) % 10]!); }
}

const box = (b: ModelBuilderApi, color: string, ribbon: string): void => { b.mat(GLAZE, color).box(0.18, 0.1, 0.13, { bevel: 0.003 }).box(0.188, 0.03, 0.138, { y: 0.085, bevel: 0.003 }); b.mat(GLAZE, ribbon).box(0.024, 0.117, 0.14, { skip: 'b' }).box(0.19, 0.117, 0.024, { skip: 'b' }); for (const s of [-1, 1]) b.at({ y: 0.117, rz: s * -0.5 }, () => b.torus(0.018, 0.006, { x: s * 0.022, segments: 8 })); };
/** Things on the palm lie before the fist. */
const palm = (b: ModelBuilderApi, fn: () => void, z = -0.08): void => { b.at({ y: 0.012, z }, fn); };

/** Bags, presents, instruments and toys, by id. */
export const CARRY: PropSet = {
  'plastic-bag': held('thin plastic bag', 0.02, { size: [0.28, 0.36, 0.12], color: '#f2f4f4', at: [0, -0.32, 0] }, (b, s) => shoppingBag(b, { plastic: true, color: pick(['#f2f4f4', '#7ab0d8', '#f0c84a'], s) })),
  'shopping-bag': held('paper bag from a shop', 0.8, { size: [0.3, 0.36, 0.12], color: '#a8272c', at: [0, -0.33, 0] }, (b, s) => shoppingBag(b, { color: pick(['#a8272c', '#1f3f5a', '#e8dcc0', '#2f6b4a'], s) })),
  'grocery-bag': held('full plastic bag from the market, greens and bread look out', 3, { size: [0.3, 0.4, 0.16], color: '#7ab0d8', at: [0, -0.32, 0] }, (b) => shoppingBag(b, { plastic: true, d: 0.2, color: '#8ab8d8', full: true })),
  handbag: held('leather handbag', 0.9, { size: [0.28, 0.2, 0.11], color: '#7a3a24', at: [0, -0.26, 0] }, (b, s) => { const c = pick(['#7a3a24', '#1f1f24', '#a8202c', '#c9a878'], s); b.mat('leather', c).box(0.28, 0.19, 0.11, { y: -0.36, taper: [0.86, 0.6], round: 0.02 }); if (b.detail) { b.box(0.2, 0.09, 0.008, { y: -0.27, z: -0.042, round: 0.004 }); b.mat('gold').box(0.028, 0.018, 0.008, { y: -0.272, z: -0.05 }); } b.mat('leather', shade(c, 0.8)).tube([[-0.09, -0.18, 0], [-0.06, -0.03, 0], [0, -0.008, 0], [0.06, -0.03, 0], [0.09, -0.18, 0]], 0.007, { segments: 5, elbow: 0.05 }); }),
  briefcase: held('leather briefcase', 2.5, { size: [0.42, 0.3, 0.09], color: '#3a2418', at: [0, -0.19, 0] }, (b) => { b.mat('leather', '#3f281b').box(0.42, 0.29, 0.085, { y: -0.335, round: 0.014 }); b.mat('gold').box(0.03, 0.02, 0.006, { x: -0.13, y: -0.09, z: -0.043 }).box(0.03, 0.02, 0.006, { x: 0.13, y: -0.09, z: -0.043 }); b.mat('leather', '#2a1a12').tube([[-0.06, -0.05, 0], [-0.055, 0, 0], [0.055, 0, 0], [0.06, -0.05, 0]], 0.009, { segments: 6, elbow: 0.02 }); }),
  suitcase: held('suitcase on wheels, handle pulled out', 14, { size: [0.42, 0.68, 0.25], color: '#2f5f7a', at: [0, -0.6, 0.08] }, (b, s) => suitcase(b, pick(['#2f5f7a', '#a83a3a', '#3a3d42', '#c9a83c'], s))),
  'garbage-bag': held('black rubbish bag', 4, { size: [0.42, 0.5, 0.36], color: '#17181b', at: [0, -0.3, 0] }, (b) => { b.mat(GLAZE, '#1a1b1f'); skin(b, b.detail ? 14 : 7, b.detail ? 8 : 4, (u, v) => { const a = u * TAU, k = v < 0.12 ? 0.18 + v : Math.sin(Math.min(1, (v - 0.12) * 1.5 + 0.2) * 1.57) * (v > 0.95 ? 0.6 : 1), n = 1 + 0.09 * Math.sin(a * 5 + v * 8) + 0.05 * Math.sin(a * 9 - v * 14); return [0.2 * k * n * Math.cos(a), -0.02 - v * 0.52, 0.175 * k * n * Math.sin(a)]; }, true); b.at({ y: -0.02 }, () => ball(b, 0.035, { y: 0.03, squash: 1.2, seg: 7, rings: 4 })); }),
  'rubbish-bin': held('small bin with a swing handle, for street cleaners', 2.5, { size: [0.3, 0.36, 0.3], color: '#2f6b4a', at: [0, -0.4, 0] }, (b) => { b.mat(SATIN, '#2f7a50').lathe([[0, -0.56], [0.12, -0.56], [0.15, -0.23], [0.158, -0.225], [0.142, -0.23], [0.136, -0.3]], { segments: 14, caps: false }); b.mat('black').cylinder(0.138, 0.003, { y: -0.3, segments: 14 }); b.mat('steel').tube([[-0.152, -0.24, 0], [-0.13, -0.05, 0], [0, 0, 0], [0.13, -0.05, 0], [0.152, -0.24, 0]], 0.004, { segments: 5, elbow: 0.06 }); }),
  'cardboard-box': held('cardboard box held in both hands', 2, { size: [0.36, 0.24, 0.28], color: '#b98f5e', at: [-0.17, 0.05, -0.14] }, (b) => b.at({ x: -0.18, y: -0.06, z: -0.14 }, () => { b.mat('paper', '#b98f5e').box(0.36, 0.24, 0.28); b.mat('paper', '#d8c49a').box(0.05, 0.0012, 0.282, { y: 0.24 }).box(0.05, 0.06, 0.0012, { y: 0.18, z: -0.1408 }).box(0.05, 0.06, 0.0012, { y: 0.18, z: 0.1408 }); b.mat('paper', '#6a4c2e').box(0.08, 0.05, 0.001, { x: 0.1, y: 0.03, z: -0.1406, skip: 'k' }); })),
  'gift-box': held('present with a ribbon', 0.5, { size: [0.19, 0.13, 0.14], color: '#7a2a5a', at: [0, 0.07, -0.08] }, (b, s) => { const [c, r] = pick([['#8a2f6a', '#f2d06a'], ['#a8202c', '#f7f2e2'], ['#1f5f6a', '#f0b84a']] as const, s); palm(b, () => box(b, c, r)); }),
  umbrella: held('open umbrella over the head', 0.5, { size: [1, 0.22, 1], color: '#23262c', at: [0, 0.82, 0] }, (b, s) => umbrella(b, { color: pick(['#23262c', '#a8202c', '#1f3f7a', '#d8a22c'], s) })),
  'umbrella-closed': held('folded umbrella with a crook handle', 0.5, { size: [0.07, 0.8, 0.07], color: '#23262c', at: [0, -0.4, 0] }, (b, s) => closedUmbrella(b, pick(['#23262c', '#a8202c', '#1f3f7a'], s))),
  newspaper: held('folded newspaper', 0.2, { size: [0.21, 0.27, 0.02], color: '#efece1', at: [0, 0.05, 0] }, (b, s) => b.at({ y: -0.06, rx: -0.3 }, () => frontPage(b, s))),
  'newspaper-open': held('open newspaper for reading, both hands', 0.2, { size: [0.6, 0.4, 0.05], color: '#efece1', at: [-0.24, 0.12, 0] }, (b) => b.at({ x: -0.27, y: -0.05 }, () => { for (const s of [-1, 1]) b.at({ ry: s * 0.3 }, () => { b.at({ x: s * 0.15 }, () => frontPage(b, s + 1, 0.3, 0.4)); b.at({ x: s * 0.15, ry: Math.PI }, () => frontPage(b, s + 4, 0.298, 0.398)); }); })),
  book: held('closed book', 0.4, { size: [0.14, 0.2, 0.03], color: '#1f4f7a', at: [0, 0.03, 0] }, (b, s) => b.at({ y: -0.07 }, () => { const c = pick(['#1f4f7a', '#8f2430', '#2f6b4a'], s); b.mat('paper').box(0.13, 0.19, 0.024, { y: 0.005, x: -0.003 }); b.mat(SATIN, c).box(0.138, 0.2, 0.003, { z: -0.0135 }).box(0.138, 0.2, 0.003, { z: 0.0135 }).box(0.003, 0.2, 0.03, { x: 0.068 }); b.mat(SATIN, '#f0d890').box(0.09, 0.02, 0.001, { y: 0.14, z: -0.0154 }).box(0.06, 0.01, 0.001, { y: 0.045, z: -0.0154 }); })),
  'book-open': held('open book, pages to the reader', 0.4, { size: [0.28, 0.03, 0.2], color: '#f1ead8', at: [0, 0.03, -0.09] }, (b) => palm(b, () => b.at({ rx: 0.35 }, () => { for (const s of [-1, 1]) b.at({ rz: s * 0.16 }, () => { b.mat(SATIN, '#8f2430').box(0.142, 0.003, 0.2, { x: s * 0.071 }); b.mat('paper').box(0.132, 0.014, 0.19, { x: s * 0.067, y: 0.003 }); if (b.detail) { b.mat('paper', '#8a867c'); for (let i = 0; i < 12; i++) b.box(i === 11 ? 0.05 : 0.1, 0.0004, 0.004, { x: s * 0.068, y: 0.0171, z: 0.075 - i * 0.0135, skip: 'b' }); } }); }), -0.1)),
  'magazine-map': held('folded city map', 0.05, { size: [0.3, 0.2, 0.01], color: '#cfe0d0', at: [0, 0.06, 0] }, (b) => b.at({ y: -0.04 }, () => { for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; b.at({ x: (i - 1.5) * 0.072, ry: s * 0.25 }, () => { b.mat('paper', '#e8ead8').box(0.074, 0.2, 0.001); b.mat('paper', '#8fbcd8').box(0.02 + i * 0.008, 0.2, 0.0014, { x: (i - 1.5) * 0.012 }); b.mat('paper', '#e8a04a').box(0.07, 0.004, 0.0016, { y: 0.05 + i * 0.025 }).box(0.004, 0.18, 0.0016, { x: -0.02, y: 0.01 }); }); } })),
  rose: held('single red rose', 0.05, { size: [0.06, 0.42, 0.06], color: '#c8142c', at: [0, 0.08, 0] }, (b) => bouquet(b, { n: 1 })),
  tulips: held('bunch of tulips in paper', 0.3, { size: [0.22, 0.4, 0.22], color: '#e8541c', at: [0, 0.1, 0] }, (b) => bouquet(b, { kind: 'tulip', colors: ['#e23a1c', '#f2b21c', '#c41f5a'], n: 9, paper: '#e8dcc0' })),
  bouquet: held('mixed flowers in white paper', 0.4, { size: [0.22, 0.4, 0.22], color: '#e76fa6', at: [0, 0.1, 0] }, (b) => bouquet(b, { kind: 'carnation', colors: ['#e76fa6', '#f7f2ea', '#c8142c'], n: 12, paper: '#f7f3ea' })),
  balloon: held('balloon on a string', 0.01, { size: [0.26, 0.34, 0.26], color: '#e21f2c', at: [0, 0.96, 0] }, (b, s) => balloon(b, pick(['#e21f2c', '#1f7fd8', '#f7c21c', '#2fa84a', '#f25aa0'], s))),
  flag: held('flag of Türkiye on a stick', 0.15, { size: [0.45, 0.3, 0.02], color: '#e30a17', at: [0.22, 0.47, 0] }, (b) => handFlag(b)),
  tesbih: held('string of 33 prayer beads', 0.04, { size: [0.02, 0.17, 0.06], color: '#c8741c', at: [0, -0.07, 0] }, (b, s) => prayerBeads(b, pick(['#c8741c', '#1f2024', '#2f6b5a'], s))),
  nazar: held('evil eye bead on a cord', 0.05, { size: [0.06, 0.12, 0.012], color: '#123fa8', at: [0, -0.07, 0] }, (b) => { b.mat('fabric', '#1f3f8a').tube([[-0.004, 0, 0], [0, -0.06, 0]], 0.0014, { segments: 3 }).tube([[0.004, 0, 0], [0, -0.06, 0]], 0.0014, { segments: 3 }); evilEye(b, 0.03, { y: -0.088, z: 0.003 }); b.at({ y: -0.088, z: 0.0025, ry: Math.PI }, () => evilEye(b, 0.03)); }),
  'fridge-magnet': held('souvenir magnet of the Maiden’s Tower', 0.05, { size: [0.06, 0.08, 0.01], color: '#f4f0e4', at: [0, 0.02, -0.01] }, (b) => b.at({ y: -0.012, z: -0.012 }, () => { b.mat(GLAZE, '#2a7ab8').box(0.07, 0.014, 0.012, { bevel: 0.003 }); b.mat(GLAZE, '#a8a094').box(0.05, 0.012, 0.011, { y: 0.013 }); b.mat(GLAZE, '#f7f0de').box(0.02, 0.034, 0.011, { x: -0.006, y: 0.024 }).box(0.022, 0.014, 0.01, { x: 0.014, y: 0.024 }); b.mat(GLAZE, '#8a4a34').box(0.024, 0.004, 0.012, { x: 0.014, y: 0.038 }); b.mat(GLAZE, '#6f7f8c').cylinder(0.011, 0.012, { x: -0.006, y: 0.058, top: 0.002, segments: 8 }).cylinder(0.0008, 0.014, { x: -0.006, y: 0.069, segments: 3 }); })),
  'iznik-tile': held('painted İznik tile, 15 cm', 0.4, { size: [0.15, 0.15, 0.01], color: '#7fb0c8', at: [0, 0.05, 0] }, (b) => b.at({ y: -0.03, rx: -0.2 }, () => { b.mat('iznik').box(0.15, 0.15, 0.009); b.mat(DRY, '#c9a888').box(0.148, 0.148, 0.004, { y: 0.001, z: 0.005 }); })),
  cezve: held('copper coffee pot, handle in the fist', 0.3, { size: [0.08, 0.07, 0.2], color: '#c47a44', at: [0, -0.02, -0.1] }, (b) => b.at({ y: -0.075, z: -0.13, ry: -Math.PI / 2 }, () => pot(b, { coffee: true }))),
  football: held('football, 22 cm, on the palm', 0.43, { size: [0.2, 0.2, 0.2], color: '#f0f0ec', at: [0, 0.12, -0.05] }, (b) => b.at({ y: 0.125, z: -0.05 }, () => football(b)), ['ball']),
  saz: held('bağlama, seven strings, 1 m', 1.2, { size: [1, 0.25, 0.12], color: '#8a5a34', at: [-0.3, -0.1, 0.04] }, (b) => saz(b), ['music']),
  darbuka: held('brass goblet drum', 2.5, { size: [0.25, 0.25, 0.42], color: '#c9a24a', at: [0, -0.06, 0] }, (b) => darbuka(b), ['music']),
  'tray-teas': held('hanging tray with teas', 1.8, { size: [0.34, 0.2, 0.34], color: '#c9ccd0', at: [0, -0.25, 0] }, (b) => b.at({ y: -0.35 }, () => hangingTeaTray(b)), ['work']),
  fish: held('fresh bonito held by the tail', 1, { size: [0.08, 0.4, 0.06], color: '#4d6b7d', at: [0, -0.18, 0] }, (b) => b.at({ y: -0.17, x: 0.02, rz: -Math.PI / 2 }, () => fish(b, 0.4))),
};
