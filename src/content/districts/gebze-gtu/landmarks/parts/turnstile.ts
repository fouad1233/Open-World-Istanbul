/** What stands in the ways of a campus gate: turnstiles, swing gates and rails of steel tube, lift gates, posts that give way. The front looks to -Z. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Skin } from './front.ts';

const STEEL: Skin = ['metal-painted', '#c9c8c3'], INNER: Skin = ['metal-painted', '#a9a59b'], TUBE: Skin = ['chrome', '#b9bcbf'], DARK: Skin = ['black'];

const tube = (b: ModelBuilderApi, path: readonly Vec3[], r = 0.021): void => void b.mat(...TUBE).tube(path, r, { segments: b.detail ? 8 : 4, elbow: b.detail ? 0.07 : 0 });

/** Turnstile with three arms, body 0.28 x 1.05 m; its arms reach 0.5 m to +X, the left hand of those who come in. */
export function turnstile(b: ModelBuilderApi): void {
  const w = 0.27, h = 1, d = 1.05;
  // Narrower than it looks: people have to get through between two of them.
  b.collideBox(0.08, h, d, { z: d / 2 });
  if (b.lod === 2) return;
  b.mat(...STEEL).box(w, h - 0.16, 0.2, { z: 0.1, skip: 'b' }).box(w, h - 0.16, 0.16, { z: d - 0.08, skip: 'b' }).box(w, 0.16, d, { y: h - 0.16, bevel: b.detail ? 0.006 : 0 });
  b.mat(...INNER).box(w - 0.09, h - 0.16, d - 0.36, { z: d / 2 + 0.02, skip: 'tb' });
  b.mat(...TUBE);
  // Hub on the left flank; one arm lies across the way, the two others hang.
  const hub: Vec3 = [w / 2 + 0.02, h - 0.22, d * 0.42];
  for (const [x, y, z] of [[0.5, 0, 0], [0.13, -0.33, -0.24], [0.13, -0.3, 0.27]] as const) b.tube([hub, [hub[0] + x, hub[1] + y, hub[2] + z]], 0.019, { segments: b.detail ? 8 : 4 });
  if (!b.detail) return;
  b.at({ x: hub[0] - 0.03, y: hub[1], z: hub[2], rz: -Math.PI / 2 }, () => b.mat('metal-painted', '#7d8083').cylinder(0.05, 0.07, { segments: 10 }));
  // Reader for the card on the left, green arrow on the right, a sheet of paper below.
  b.mat('plastic', '#d8d3bb').box(0.095, 0.13, 0.03, { x: 0.075, y: 0.73, z: -0.012, bevel: 0.005 }).mat(...DARK).box(0.08, 0.12, 0.008, { x: -0.045, y: 0.735, z: -0.002, bevel: 0.003 });
  b.mat('led-green', '#38f26a');
  for (const [x, y, r, l] of [[-0.045, 0.815, 0, 0.045], [-0.021, 0.79, Math.PI / 2, 0.045], [-0.047, 0.79, Math.PI / 4, 0.07]] as const) b.at({ x, y, z: -0.008, rz: r }, () => b.box(l, 0.009, 0.003, { y: -0.0045 }));
  b.sign('KARTINIZI\nOKUTUNUZ', 0.2, 0.11, { y: 0.57, z: -0.003, background: '#eceadf', color: '#3a3a38', glow: 0 });
}

/** Rail of steel tube along z: two legs, a bow and two bars, `d` deep. */
export function steelRail(b: ModelBuilderApi, d = 0.7, h = 1): void {
  if (b.lod === 2) return;
  tube(b, [[0, 0, 0], [0, h, 0], [0, h, d], [0, 0, d]], 0.024);
  for (const y of [h * 0.38, h * 0.66]) tube(b, [[0, y, 0], [0, y, d]], 0.01);
  if (b.detail) for (const z of [0, d]) b.cylinder(0.055, 0.015, { z, segments: 12 });
  b.collideBox(0.06, h, d, { z: d / 2 });
}

/** Swing gate: a post at the origin and a bow of tube to -X with a plate on it, blue with a sheet of paper or white with the no-entry sign. */
export function swingGate(b: ModelBuilderApi, w: number, kind: 'blue' | 'no-entry'): void {
  if (b.lod === 2) return;
  const [lo, hi] = [0.62, 0.92];
  b.mat(...STEEL).box(0.075, kind === 'blue' ? 1.12 : 1.02, 0.075, { bevel: b.detail ? 0.008 : 0 });
  tube(b, [[-0.03, hi, 0], [-w, hi, 0], [-w, lo, 0], [-0.03, lo, 0]], 0.014);
  const x = -w / 2, pw = Math.min(0.62, w - 0.16);
  b.mat('plastic', kind === 'blue' ? '#2331b4' : '#e9e8e4').box(pw, hi - lo + 0.03, 0.014, { x, y: lo - 0.015, z: -0.01 });
  if (!b.detail) return;
  if (kind === 'blue') return void b.sign('LÜTFEN\nDOKUNMAYINIZ', 0.3, 0.2, { x, y: lo + 0.045, z: -0.019, background: '#e6e8ea', color: '#2c3140', glow: 0 });
  b.mat('plastic', '#d8281f').at({ x, y: (lo + hi) / 2, z: -0.018, rx: -Math.PI / 2 }, () => b.cylinder(0.105, 0.003, { segments: 20 }));
  b.mat('plastic', '#f0efec').box(0.15, 0.035, 0.004, { x, y: (lo + hi) / 2 - 0.017, z: -0.023 });
}

/** Lift gate: grey box and a white arm with red bands, `reach` metres to +X. Only the box stops cars, as the barrier of a gate that is manned. */
export function liftGate(b: ModelBuilderApi, reach: number): void {
  b.collideBox(0.34, 1, 0.34);
  b.mat('metal-painted', '#5c6066').box(0.32, 0.98, 0.32, { bevel: b.detail ? 0.012 : 0 });
  if (b.lod === 2) return;
  b.mat('plastic', '#eeece6').box(reach, 0.1, 0.045, { x: reach / 2 - 0.1, y: 0.86, z: -0.19 });
  if (!b.detail) return;
  b.mat('metal-painted', '#3d4146').box(0.34, 0.05, 0.34, { y: 0.98 }).mat('plastic', '#c62a22');
  for (let i = 0; i < 4; i++) b.box(reach * 0.07, 0.104, 0.049, { x: reach * (0.16 + i * 0.23), y: 0.858, z: -0.19 });
  b.mat('metal-painted', '#c9ccce').box(0.07, 0.12, 0.01, { y: 0.55, z: -0.163 }).mat('metal-painted', '#5c6066').box(0.12, 0.14, 0.05, { y: 0.84, z: -0.165 });
}

/** Post of the lanes that bends when a car drives over it: orange with black feet and pale rings. */
export function flexPost(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mat('rubber').cylinder(0.11, 0.05, { segments: b.detail ? 14 : 6, top: 0.09 }).mat('plastic', '#e4501c').cylinder(0.05, 0.68, { y: 0.04, segments: b.detail ? 12 : 6, top: 0.038 });
  if (b.detail) for (const y of [0.42, 0.56]) b.mat('plastic', '#2b2b2c').cylinder(0.046, 0.045, { y, segments: 12, caps: false });
}
