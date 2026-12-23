import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { shade } from './produce.ts';
import { TAU, far, pick, sheet } from './shapes.ts';

export type AwningKind = 'straight' | 'striped' | 'basket' | 'box' | 'tin' | 'glass';
export interface AwningOptions {
  kind?: AwningKind;
  /** Width along the wall and reach over the pavement, metres. */
  w?: number; d?: number;
  /** Height of the front edge and of the fixing on the wall. */
  y?: number; top?: number;
  color?: string; stripe?: string;
  /** Text on the falling edge. */
  text?: string;
}

/**
 * Awning on a wall: the wall stands at z = 0 and looks to -Z, the ground is y = 0. Six kinds: straight with scallops, striped,
 * round basket, slim box with folding arms, tin on brackets, glass on steel.
 */
export function awning(b: ModelBuilderApi, o: AwningOptions = {}): void {
  const { kind = 'straight', w = 3, d = 1.3, y = 2.35 } = o, top = o.top ?? y + (kind === 'glass' || kind === 'tin' ? 0.22 : 0.55), color = o.color ?? { straight: '#a8272c', striped: '#2f6b4a', basket: '#7a1f2c', box: '#3a3d42', tin: '#9aa3a8', glass: '#cfe3e8' }[kind], stripe = o.stripe ?? '#f4efe0';
  const slat = kind === 'striped' ? 0.22 : w, n = Math.max(1, Math.round(w / slat)), s = w / n;
  if (b.lod === 2) { b.mat('canvas-awning', color); sheet(b, 1, 1, (u, v) => [(u - 0.5) * w, top + (y - top) * v, -d * v]); return; }
  if (kind === 'tin' || kind === 'glass') {
    const slope = Math.atan2(top - y, d), len = Math.hypot(top - y, d);
    b.mat(kind === 'tin' ? 'corrugated' : 'glass', color).at({ y: top, rx: -slope }, () => b.box(w, 0.014, len, { z: -len / 2 }));
    b.mat(kind === 'tin' ? 'iron-black' : 'steel');
    const m = Math.max(2, Math.round(w / 1.4) + 1);
    for (let i = 0; i < m; i++) b.at({ x: (i / (m - 1) - 0.5) * (w - 0.08) }, () => { b.tube([[0, top - 0.02, 0], [0, y - 0.02, -d + 0.03]], 0.018, { segments: 5 }); if (kind === 'tin') b.tube([[0, y - 0.3, 0], [0, (y + top) / 2 - 0.03, -d * 0.55]], 0.014, { segments: 5 }); else if (b.detail) b.tube([[0, top + 0.5, 0], [0, y + 0.03, -d * 0.85]], 0.007, { segments: 5 }); });
    b.box(w, 0.04, 0.03, { y: y - 0.03, z: -d }).box(w, 0.05, 0.03, { y: top - 0.04, z: -0.015 });
    return;
  }
  // Round basket: the cloth is a quarter circle; the others are flat and sag a little.
  const at = (v: number): readonly [number, number] => kind === 'basket' ? [y + (top + 0.25 - y) * Math.cos((v * Math.PI) / 2) ** 0.9, -d * Math.sin((v * Math.PI) / 2)] : [top + (y - top) * v - 0.03 * Math.sin(v * Math.PI), -d * v];
  const steps = b.detail ? (kind === 'basket' ? 7 : 3) : 2, fall = kind === 'box' ? 0.16 : 0.22, bays = Math.max(1, Math.round(s / 0.2));
  for (let i = 0; i < n; i++) {
    const x0 = (i - n / 2) * s, c = kind === 'striped' && i % 2 ? stripe : color;
    b.mat('canvas-awning', c);
    sheet(b, 1, steps, (u, v) => { const [q, z] = at(v); return [x0 + u * s, q, z]; });
    const [q, z] = at(1);
    // Falling edge with scallops.
    const cols = b.detail && kind !== 'box' ? bays * 4 : 1;
    sheet(b, cols, 1, (u, v) => [x0 + u * s, q - v * (fall * (kind === 'box' || !b.detail ? 1 : 0.72) + (cols > 1 ? 0.06 * Math.abs(Math.sin(u * Math.PI * bays)) : 0)), z - 0.003 * v]);
    if (cols > 1 && kind !== 'striped') { b.mat('canvas-awning', stripe); sheet(b, 1, 1, (u, v) => [x0 + u * s, q - 0.012 - v * 0.018, z - 0.006]); }
  }
  if (kind === 'basket') for (const side of [-1, 1]) { b.mat('canvas-awning', shade(color, 0.92)); for (const turn of [1, -1]) for (let k = 0; k < steps; k++) { const [a, c] = at(k / steps), [e, f] = at((k + 1) / steps), p: Vec3[] = [[(side * w) / 2, y - 0.02, 0], [(side * w) / 2, a, c], [(side * w) / 2, e, f]]; b.tri(...((turn > 0 ? p : p.reverse()) as [Vec3, Vec3, Vec3])); } }
  if (b.detail) {
    b.mat('steel', '#c9ccce');
    if (kind === 'box') { b.mat('metal-painted', '#d9dadb').box(w + 0.06, 0.14, 0.14, { y: top - 0.05, z: -0.07, round: 0.04 }); b.mat('steel').box(w, 0.045, 0.045, { y: y - 0.02, z: -d + 0.02 }); for (const x of [-1, 1]) b.tube([[x * w * 0.42, top - 0.02, -0.12], [x * w * 0.2, (top + y) / 2 - 0.05, -d * 0.52], [x * w * 0.4, y, -d + 0.03]], 0.016, { segments: 5 }); } else { for (const x of [-1, 1]) b.tube([[x * (w / 2 - 0.03), y - 0.02, 0], [x * (w / 2 - 0.03), y - 0.01, -d + 0.02]], 0.013, { segments: 5 }); b.box(w - 0.04, 0.024, 0.024, { y: y - 0.02, z: -d + 0.025 }); }
  }
  if (o.text) b.sign(o.text, Math.min(w * 0.8, o.text.length * 0.13), fall * 0.62, { y: y - fall * 0.72, z: -d - 0.009, background: color, color: stripe, font: 'display' });
}

export type UmbrellaKind = 'square' | 'round' | 'market' | 'striped' | 'giant' | 'closed';

/** Sun umbrella on a foot, open at 2.1 m head height. Six kinds; `giant` is 4 m wide for squares. */
export function sunUmbrella(b: ModelBuilderApi, o: { kind?: UmbrellaKind; w?: number; color?: string; stripe?: string } = {}): void {
  const { kind = 'square' } = o, w = o.w ?? { square: 2.4, round: 2.4, market: 3, striped: 2, giant: 4, closed: 2.4 }[kind], color = o.color ?? '#efe8d6', stripe = o.stripe ?? '#f7f3e8';
  const h = kind === 'giant' ? 2.5 : 2.1, rise = w * 0.17, n = kind === 'square' || kind === 'giant' ? 4 : 8, r = n === 4 ? (w / 2) * Math.SQRT2 : w / 2, first = n === 4 ? Math.PI / 4 : 0;
  b.collideCylinder(0.22, 1.2);
  if (b.lod < 2) { b.mat(kind === 'striped' ? 'steel' : 'wood-light', kind === 'striped' ? undefined : '#a8784a').cylinder(kind === 'giant' ? 0.045 : 0.024, h + rise, { segments: 7 }); b.mat('concrete').box(kind === 'giant' ? 0.9 : 0.5, 0.08, kind === 'giant' ? 0.9 : 0.5, { bevel: 0.01 }); }
  if (kind === 'closed') { b.mat('canvas-awning', color).at({ y: 1.05 }, () => b.lathe([[0.02, 0], [0.1, 0.03], [0.085, 0.5], [0.06, 0.6], [0.09, 0.7], [0.03, 1.35], [0, 1.4]], { segments: 9, flat: true })); return; }
  const at = (k: number, v: number): Vec3 => { const f = first + (k * TAU) / n; return [r * v * Math.cos(f), h + rise * (1 - v) - 0.02 * Math.sin(v * Math.PI) * w, r * v * Math.sin(f)]; };
  for (let k = 0; k < n; k++) {
    b.mat('canvas-awning', kind === 'striped' && k % 2 ? stripe : color);
    const mix = (v: number, u: number): Vec3 => { const p = at(k, v), q = at(k + 1, v); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - 0.03 * Math.sin(u * Math.PI) * v * v, p[2] + (q[2] - p[2]) * u]; };
    sheet(b, b.detail ? 3 : 1, b.detail ? 3 : 1, (u, v) => mix(v, 1 - u));
    if (b.lod === 2) continue;
    if (kind !== 'square' || b.detail) sheet(b, b.detail ? 6 : 1, 1, (u, v) => { const p = mix(1, 1 - u); return [p[0], p[1] - v * (0.13 + (kind === 'market' ? 0.05 * Math.abs(Math.sin(u * Math.PI * 3)) : 0)), p[2]]; });
    if (b.detail) { b.mat('wood-light', '#a8784a'); const p = at(k, 0.98), q = at(k, 0.5); b.tube([[0, h + rise - 0.1, 0], [p[0], p[1] - 0.035, p[2]]], 0.008, { segments: 3 }).tube([[0, h - 0.18, 0], [q[0], q[1] - 0.05, q[2]]], 0.007, { segments: 3 }); }
  }
  if (b.detail && kind !== 'striped') { b.mat('canvas-awning', shade(color, 0.93)).at({ y: h + rise * 0.86 }, () => b.lathe([[r * 0.2, 0], [0.03, rise * 0.24], [0, rise * 0.25]], { segments: n, flat: true, caps: false })); }
}

const AWN: ReadonlyArray<readonly [AwningKind, string]> = [['straight', 'cloth with scalloped edge'], ['striped', 'striped cloth with scalloped edge'], ['basket', 'round basket form of old pastry shops'], ['box', 'slim modern one with folding arms'], ['tin', 'corrugated tin on iron brackets'], ['glass', 'glass on steel rods']];
const TONES = ['#a8272c', '#2f6b4a', '#1f4f7a', '#c98a24', '#7a2f4a'] as const;

/** Awnings (3 m, and 5 m as `-wide`) and umbrellas by id. An awning hangs on a wall at z = 0 above y = 0. */
export const SUNSHADES: PropSet = {
  ...Object.fromEntries(AWN.flatMap(([kind, words]) => ([['', 3], ['-wide', 5]] as const).map(([tail, w]): [string, PropDef] => [`awning-${kind}${tail}`, { about: `awning, ${words}, ${w} m; the wall is at z = 0`, build: (b, { seed }) => awning(b, { kind, w, color: ['tin', 'glass', 'box'].includes(kind) && seed % 2 === 0 ? undefined : kind === 'glass' || kind === 'tin' ? undefined : pick(TONES, seed) }), tags: ['shop', 'wall'] }]))),
  ...Object.fromEntries((['square', 'round', 'market', 'striped', 'giant', 'closed'] as const).map((kind): [string, PropDef] => [`parasol-${kind}`, { about: `sun umbrella, ${{ square: 'square, 2.4 m', round: 'round, 2.4 m', market: 'round with scallops, 3 m', striped: 'striped for the beach, 2 m', giant: 'square, 4 m, for squares', closed: 'folded' }[kind]}`, build: (b, { seed }) => { if (kind !== 'closed' || !far(b, 0.2, 1.4, 0.2, '#e8e0cc', { y: 1 })) sunUmbrella(b, { kind, color: kind === 'striped' ? pick(['#d8342c', '#1f6fb8', '#e8a42c'], seed) : pick(['#efe8d6', '#a8272c', '#2f5a4a', '#d8a23a'], seed) }); }, mass: kind === 'giant' ? 90 : 35, breaksAt: 4, tags: ['cafe', 'terrace'] }])),
};
