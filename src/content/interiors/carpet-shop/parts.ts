import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;

export interface Pattern {
  field: string;
  border: string;
  line: string;
  accent: string;
  style: 'medallion' | 'prayer' | 'boxes' | 'stripes';
}

/** Seven carpets of the house. */
export const CARPETS: readonly Pattern[] = [
  { field: '#8a1f24', border: '#1f2f4f', line: '#e2cf9e', accent: '#c98a3a', style: 'medallion' },
  { field: '#1f3f63', border: '#8a2a24', line: '#e8dcb8', accent: '#4f8a8a', style: 'medallion' },
  { field: '#2f5a44', border: '#7a2420', line: '#e6d29a', accent: '#d9a23a', style: 'prayer' },
  { field: '#b5532a', border: '#3a2a22', line: '#f0dfb0', accent: '#27506a', style: 'boxes' },
  { field: '#d9c597', border: '#7a2a24', line: '#2f3f56', accent: '#a8452a', style: 'medallion' },
  { field: '#9a2f2a', border: '#2f4a3a', line: '#ecd9a4', accent: '#1f3a5a', style: 'stripes' },
  { field: '#5a2440', border: '#c08a3a', line: '#f0e2bd', accent: '#2f6a72', style: 'boxes' },
];

/** Flat carpet from z = 0 to z = -l, `w` wide, pile up, 12 mm thick. Every colour is its own thin layer. */
export function carpet(b: B, w: number, l: number, { field, border, line, accent, style }: Pattern): void {
  let y = 0.008;
  const layer = (tone: string, inset: number): void => {
    b.mat('carpet', tone).box(w - inset * 2, y, l - inset * 2, { z: -l / 2, skip: 'b' });
    y += 0.0012;
  };
  layer(line, 0);
  layer(border, 0.03);
  layer(line, w * 0.13);
  layer(field, w * 0.13 + 0.025);
  const lozenge = (x: number, z: number, rx: number, rz: number, tone: string, lift: number): void => {
    b.mat('carpet', tone).quad([x - rx, y + lift, z], [x, y + lift, z + rz], [x + rx, y + lift, z], [x, y + lift, z - rz]);
  };
  // Border: a chain of lozenges.
  const bw = w * 0.13, across = Math.round((w - bw) / 0.17), along = Math.round((l - bw) / 0.17);
  for (let i = 0; i <= along; i++) for (const s of [-1, 1]) lozenge(s * (w / 2 - bw / 2 - 0.012), -bw / 2 - (i * (l - bw)) / along, bw * 0.24, 0.06, i % 2 ? accent : line, 0);
  for (let i = 1; i < across; i++) for (const z of [-bw / 2, -l + bw / 2]) lozenge(-w / 2 + bw / 2 + (i * (w - bw)) / across, z, 0.06, bw * 0.24, i % 2 ? accent : line, 0);
  const m = -l / 2, iw = w / 2 - bw - 0.03;
  if (style === 'medallion') {
    for (const [k, tone] of [[1, line], [0.92, accent], [0.68, line], [0.62, border], [0.34, line], [0.27, field]] as const) lozenge(0, m, iw * 0.78 * k, l * 0.27 * k, tone, (1 - k) * 0.004);
    for (const s of [-1, 1]) {
      lozenge(0, m + s * l * 0.33, iw * 0.2, l * 0.06, line, 0);
      lozenge(0, m + s * l * 0.33, iw * 0.13, l * 0.04, accent, 0.0012);
      for (const x of [-1, 1]) lozenge(x * iw * 0.78, m + s * l * 0.3, iw * 0.2, l * 0.07, border, 0);
    }
  } else if (style === 'prayer') {
    const top = -l + bw + 0.1;
    b.mat('carpet', accent).box(iw * 1.7, 0.001, l * 0.42, { y, z: -l * 0.42 }).tri([-iw * 0.85, y + 0.001, -l * 0.63], [iw * 0.85, y + 0.001, -l * 0.63], [0, y + 0.001, top]);
    b.mat('carpet', line).box(0.03, 0.001, l * 0.16, { y: y + 0.0012, z: top + l * 0.2 }).mat('carpet', field);
    lozenge(0, top + l * 0.34, iw * 0.24, l * 0.06, line, 0.0015);
    lozenge(0, top + l * 0.34, iw * 0.15, l * 0.038, border, 0.0025);
  } else if (style === 'boxes') {
    const n = Math.max(2, Math.round((l - bw * 2) / (iw * 1.1)));
    for (let i = 0; i < n; i++) {
      const z = -bw - ((i + 0.5) * (l - bw * 2)) / n, r = iw * 0.46;
      b.mat('carpet', line).box(r * 2.2, 0.001, r * 2.0, { y, z }).mat('carpet', i % 2 ? accent : border).box(r * 2.05, 0.001, r * 1.85, { y: y + 0.0012, z });
      for (const [k, tone] of [[0.92, line], [0.78, field], [0.4, line], [0.28, accent]] as const) lozenge(0, z, r * k, r * k * 0.9, tone, 0.0026 + (1 - k) * 0.002);
    }
  } else {
    const n = Math.round((l - bw * 2) / 0.22);
    for (let i = 0; i < n; i++) {
      const z = -bw - ((i + 0.5) * (l - bw * 2)) / n;
      b.mat('carpet', [border, accent, line][i % 3]!).box(iw * 1.96, 0.001, 0.1, { y, z });
      for (let k = -2; k <= 2; k++) lozenge(k * iw * 0.36, z, iw * 0.11, 0.035, [line, field, border][i % 3]!, 0.0015);
    }
  }
  // Fringes at both ends.
  b.mat('fabric', '#efe6cf');
  for (const z of [0.03, -l - 0.03]) for (let i = 0; i < w / 0.045; i++) b.box(0.012, 0.004, 0.07, { x: -w / 2 + 0.02 + i * 0.045, z, ry: b.random(-0.2, 0.2), skip: 'b' });
}

/** Rolled carpet standing upright or lying: axis along y from 0 to `l`. */
export function roll(b: B, l: number, r: number, { field, border, line }: Pattern): void {
  b.mat('carpet', '#c9b48a').cylinder(r, l, { segments: 13, caps: false }).mat('carpet', field).cylinder(r + 0.003, l * 0.1, { segments: 13, caps: false }).cylinder(r + 0.003, l * 0.1, { y: l * 0.9, segments: 13, caps: false }).mat('carpet', border).cylinder(r + 0.004, 0.05, { y: l * 0.2, segments: 13, caps: false });
  for (const y of [0, l]) for (let k = 4; k > 0; k--) b.mat('carpet', k % 2 ? line : field).cylinder((r * k) / 4, 0.004, { y: y ? y - 0.002 * k + 0.006 : -0.004 + 0.002 * k - 0.004, segments: 13 });
}

/** Folded carpets in a pile, about 1.3 x 0.8 m. Centred. */
export function pile(b: B, n: number, shift: number): void {
  for (let i = 0; i < n; i++) {
    const p = CARPETS[(i * 3 + shift) % CARPETS.length]!;
    b.at({ y: i * 0.085, x: b.random(-0.03, 0.03), z: b.random(-0.02, 0.02), ry: b.random(-0.03, 0.03) }, (c) => c.mat('carpet', p.border).box(1.3, 0.04, 0.8, { bevel: 0.015 }).mat('carpet', p.field).box(1.31, 0.042, 0.8, { y: 0.041, bevel: 0.018 }).mat('carpet', p.line).box(1.315, 0.02, 0.5, { y: 0.03 }));
  }
  b.collideBox(1.34, n * 0.085, 0.84);
}

/** Upright loom with a half-finished carpet, balls of wool above. Front to -Z, 1.7 m wide. */
export function loom(b: B): void {
  const w = 1.6, h = 2.05;
  b.mat('wood-dark', '#6b4a30');
  for (const s of [-1, 1]) b.box(0.12, h, 0.14, { x: s * w / 2, bevel: 0.01 }).box(0.12, 0.08, 0.7, { x: s * w / 2 });
  for (const y of [0.42, 1.88]) b.at({ x: -w / 2 - 0.1, y, rz: -PI / 2 }, (c) => c.cylinder(0.06, w + 0.2, { segments: 12 }));
  b.mat('fabric', '#f1ead6');
  for (let i = 0; i < 74; i++) b.box(0.003, 1.44, 0.003, { x: -0.7 + i * 0.0192, y: 0.44, z: -0.06 });
  b.at({ y: 1.2, z: -0.062, rx: -PI / 2 }, (c) => c.at({ z: 0.76 }, (k) => carpet(k, 1.4, 0.76, CARPETS[0]!)));
  b.mat('wood-light').box(1.5, 0.03, 0.05, { y: 1.45, z: -0.07 }).at({ x: -w / 2 - 0.1, y: 2.1, rz: -PI / 2 }, (c) => c.cylinder(0.012, w + 0.2, { segments: 6 }));
  for (let i = 0; i < 9; i++) b.mat('fabric', ['#8a1f24', '#1f3f63', '#c98a3a', '#2f5a44', '#e2cf9e'][i % 5]).sphere(0.06, { x: -0.68 + i * 0.17, y: 1.94, z: -0.04, segments: 9 }).cylinder(0.002, 0.7, { x: -0.68 + i * 0.17, y: 1.25, z: -0.09, segments: 3 });
  b.mat('wood-dark', '#6b4a30').box(1.3, 0.045, 0.26, { y: 0.42, z: -0.62, bevel: 0.01 }).box(0.05, 0.42, 0.24, { x: -0.55, z: -0.62 }).box(0.05, 0.42, 0.24, { x: 0.55, z: -0.62 });
  b.collideBox(w + 0.2, h, 0.3).collideBox(1.3, 0.45, 0.28, { z: -0.62 });
}
