import type { Vec3 } from '@contracts';
import { type B, copies, fit, spread } from './parts.ts';

const MAST = '#8b9296';

/** Insulator string hanging from y = 0. */
function insulator(b: B, l = 0.5, tint = '#5b3a2e'): void {
  if (!b.detail) return void b.mat('plastic', tint).box(0.1, l, 0.1, { y: -l });
  b.mat('plastic', tint).cylinder(0.02, l, { y: -l, segments: 5 });
  for (let i = 0; i < 4; i++) b.cylinder(0.09, 0.05, { y: -l + (i + 0.3) * (l / 4), segments: 8 });
}

/** Mast beside a track at x = 0 with the arm for the contact wire `reach` metres to -X; rail head at y = 0. */
export function catenaryMast(b: B, o: { h?: number; reach?: number; wire?: number; both?: boolean; color?: string; round?: boolean } = {}): void {
  const { h = 7.6, reach = 2.9, wire = 5.4, both = false, color = MAST, round = false } = o;
  b.mat('metal-painted', color);
  if (round) b.cylinder(0.13, h, { top: 0.09, segments: b.detail ? 12 : 5 });
  else b.box(0.24, h, 0.03, { z: -0.12 }).box(0.24, h, 0.03, { z: 0.12 }).box(0.03, h, 0.22);
  b.collideBox(0.28, h, 0.28);
  if (b.lod === 2) return;
  b.mat('concrete').box(0.6, 0.25, 0.6, { y: -0.1 });
  for (const s of both ? [-1, 1] : [-1]) b.at({ ry: s > 0 ? Math.PI : 0 }, (c) => {
    c.mat('metal-painted', color).tube([[0, wire + 1.35, 0], [-reach, wire + 1.2, 0]], 0.035, { segments: 5 }).tube([[0, wire + 0.35, 0], [-reach * 0.85, wire + 1.2, 0]], 0.03, { segments: 5 }).tube([[-0.3, wire + 0.5, 0], [-reach - 0.1, wire + 0.22, 0], [-reach, wire + 0.02, 0]], 0.02, { segments: 4 });
    if (c.detail) for (const y of [wire + 1.35, wire + 0.35]) c.at({ x: -0.12, y, rz: -Math.PI / 2 }, (d) => insulator(d, 0.35));
  });
}

/** Gantry over several tracks with an arm over each; `tracks` = x of the tracks, rail head at y = 0. */
export function catenaryPortal(b: B, o: { span?: number; h?: number; wire?: number; tracks?: readonly number[]; color?: string } = {}): void {
  const { span = 14, h = 7.8, wire = 5.4, tracks = [-2.1, 2.1], color = MAST } = o, d = 0.5;
  b.mat('metal-painted', color);
  for (const x of [-span / 2, span / 2]) b.box(0.26, h, 0.26, { x, y: -0.3 }).collideBox(0.3, h, 0.3, { x });
  if (b.lod > 0) b.box(span, d, 0.2, { y: h - d - 0.3 });
  else {
    const n = Math.round(span / 0.9), at = (i: number): number => -span / 2 + (span * i) / n;
    for (const y of [h - 0.35, h - 0.35 - d]) b.box(span, 0.07, 0.07, { y, z: -0.13 }).box(span, 0.07, 0.07, { y, z: 0.13 });
    for (let i = 0; i < n; i++) b.tube([[at(i), h - 0.3 - (i % 2 ? d : 0), -0.13], [at(i + 1), h - 0.3 - (i % 2 ? 0 : d), -0.13]], 0.022, { segments: 4 }).tube([[at(i), h - 0.3 - (i % 2 ? 0 : d), 0.13], [at(i + 1), h - 0.3 - (i % 2 ? d : 0), 0.13]], 0.022, { segments: 4 });
  }
  if (b.lod === 2) return;
  for (const x of tracks) {
    b.at(x, h - 0.8, 0, (c) => { insulator(c, 0.45, '#3c4a50'); });
    b.mat('metal-painted', color).tube([[x, h - 1.25, 0], [x, wire + 1.2, 0]], 0.02, { segments: 4 }).tube([[x + 0.6, h - 0.8, 0], [x + 0.6, wire + 0.3, 0], [x, wire + 0.03, 0]], 0.025, { segments: 4 });
  }
}

/** Contact wire with its carrying cable and droppers along z over one track, supports every `step` metres. */
export function overheadLine(b: B, o: { length?: number; wire?: number; step?: number; tram?: boolean } = {}): void {
  const { length = 60, wire = 5.4, step = 45, tram = false } = o;
  if (b.lod === 2) return;
  b.mat('black').tube([[0, wire, -length / 2], [0, wire, length / 2]], 0.012, { segments: 3 });
  if (tram) return;
  const zs = fit(length, step, 0), sag = 0.75;
  for (let i = 1; i < zs.length; i++) {
    const a = zs[i - 1]!, e = zs[i]!;
    b.cable([0, wire + 1.2, a], [0, wire + 1.2, e], sag, 0.012, 3);
    if (b.detail) for (const z of fit(e - a, 7, 4)) { const u = z / ((e - a) / 2); b.box(0.01, 1.2 - sag * (1 - u * u), 0.01, { y: wire, z: (a + e) / 2 + z }); }
  }
}

/** Street pole for power or telephone lines: wood or concrete, cross arms, insulators, lamp, transformer. Anchors `wire.N`. */
export function powerPole(b: B, o: { h?: number; kind?: 'wood' | 'concrete'; arms?: number; transformer?: boolean; lamp?: boolean } = {}): void {
  const { h = 9.5, kind = 'concrete', arms = 1, transformer = false, lamp = true } = o;
  if (kind === 'wood') b.mat('wood-weathered', '#5e4e3f').cylinder(0.15, h, { top: 0.1, segments: b.detail ? 10 : 4 });
  else b.mat('concrete', '#b1ada3').box(0.36, h, 0.28, { taper: 0.5 });
  b.collideCylinder(0.18, h);
  if (b.lod === 2) return;
  for (let k = 0; k < arms; k++) {
    const y = h - 0.55 - k * 0.8;
    b.mat('metal-painted', '#747b7f').box(1.9, 0.1, 0.1, { y, z: -0.13 });
    for (const [i, x] of [-0.85, -0.3, 0.3, 0.85].entries()) {
      b.mat('plastic', '#6b4334').cylinder(0.05, 0.2, { x, y: y + 0.1, z: -0.13, segments: 6 });
      b.anchor(`wire.${k * 4 + i + 1}`, [x, y + 0.3, -0.13]);
    }
    if (b.detail) b.mat('metal-painted', '#747b7f').tube([[-0.6, y, -0.13], [0, y - 0.55, -0.1], [0.6, y, -0.13]], 0.02, { segments: 4 });
  }
  if (transformer) {
    b.mat('metal-painted', '#8a9296').box(1.2, 1.1, 0.8, { y: h * 0.52, z: -0.55, bevel: b.detail ? 0.04 : 0 }).box(1.4, 0.12, 0.7, { y: h * 0.52 - 0.12, z: -0.45 });
    if (b.detail) { for (const x of spread(7, 0.15)) b.box(0.04, 0.8, 0.12, { x, y: h * 0.52 + 0.12, z: -1 }); for (const x of [-0.35, 0, 0.35]) b.at(x, h * 0.52 + 1.45, -0.55, (c) => insulator(c, 0.35)); }
  }
  if (lamp) {
    b.mat('metal-painted', '#747b7f').tube([[0, h * 0.8, 0], [0, h * 0.8 + 0.4, -0.5], [0, h * 0.8 + 0.5, -1.4]], 0.035, { segments: 5 });
    b.mat('lamp', '#ffcf8a').box(0.22, 0.08, 0.5, { y: h * 0.8 + 0.42, z: -1.5 });
    b.light([0, h * 0.8 + 0.3, -1.5], { color: '#ffc27a', intensity: 130, range: 18, when: 'night' });
  }
}

/** Wires between two power poles that stand `length` metres apart along z. */
export function powerWires(b: B, o: { length?: number; h?: number; arms?: number; sag?: number } = {}): void {
  const { length = 35, h = 9.5, arms = 1, sag = 0.7 } = o;
  if (b.lod === 2) return;
  b.mat('black');
  for (let k = 0; k < arms; k++) for (const x of [-0.85, -0.3, 0.3, 0.85]) b.cable([x, h - 0.27 - k * 0.8, -length / 2 - 0.13], [x, h - 0.27 - k * 0.8, length / 2 - 0.13], sag, 0.014, 3);
}

/** Lattice tower of a high-voltage line with three pairs of arms along x. Anchors `wire.N` under the insulators. */
export function pylon(b: B, o: { h?: number; base?: number } = {}): void {
  const { h = 38, base = 7 } = o, waist = h * 0.62, r = (y: number): number => (y < waist ? base / 2 + (0.9 - base / 2) * (y / waist) : 0.9 - 0.65 * ((y - waist) / (h - waist))), t = b.lod === 2 ? 0.3 : 0.11;
  b.mat('steel', '#9aa1a4');
  const at = (k: number, y: number): Vec3 => { const q = r(y), s = [[1, 1], [1, -1], [-1, -1], [-1, 1]][k % 4]!; return [q * s[0]!, y, q * s[1]!]; };
  const seg = b.lod === 0 ? 4 : 3, ys: number[] = [0];
  while (ys[ys.length - 1]! < h - 0.4) { const y = ys[ys.length - 1]!; ys.push(Math.min(h, y + Math.max(1.4, r(y) * (b.lod === 0 ? 1.7 : 3)))); }
  for (let k = 0; k < 4; k++) b.tube([at(k, 0), at(k, waist), at(k, h)], t, { segments: seg });
  if (b.lod < 2) for (let i = 1; i < ys.length; i++) for (let k = 0; k < 4; k++) {
    b.tube([at(k, ys[i - 1]!), at(k + 1, ys[i]!)], 0.045, { segments: 3 });
    if (b.detail) b.tube([at(k + 1, ys[i - 1]!), at(k, ys[i]!)], 0.045, { segments: 3 }).tube([at(k, ys[i]!), at(k + 1, ys[i]!)], 0.04, { segments: 3 });
  }
  let n = 0;
  for (const [f, w] of [[0.68, 5.2], [0.81, 6.4], [0.94, 4.6]] as const) for (const s of [-1, 1]) {
    const y = h * f, q = r(y), tip: Vec3 = [s * w, y + 0.2, 0];
    for (const z of [-q, q]) { b.tube([[s * q, y, z], tip], b.lod === 2 ? 0.16 : 0.06, { segments: 3 }); if (b.lod < 2) b.tube([[s * r(y + 1.3), y + 1.3, z > 0 ? r(y + 1.3) : -r(y + 1.3)], tip], 0.05, { segments: 3 }); }
    if (b.lod < 2) b.at(tip[0], tip[1], 0, (c) => { insulator(c, 1.9, '#4d6a70'); c.mat('steel', '#9aa1a4'); });
    b.anchor(`wire.${++n}`, [tip[0], y - 1.7, 0]);
  }
  b.mat('concrete');
  if (b.lod < 2) copies(b, [0, 1, 2, 3].map((k) => { const p = at(k, 0); return { x: p[0], z: p[2] }; }), (c) => c.mat('concrete').box(0.9, 0.5, 0.9, { y: -0.2 }));
  b.collideBox(base, 6, base);
}
