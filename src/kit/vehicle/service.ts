/** Working gear on the roof and flanks: taxi signs, light bars, boxes, ladders, lettering. Put roof parts on with `onRoof`. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { Host } from './body.ts';
import { pod, slab } from './forms.ts';
import { lettering, letteringWidth } from './lettering.ts';
import { normalAt } from './surface.ts';

/** Lit roof sign with a word on both sides, 0.62 m wide. */
export function taxiSign(b: ModelBuilderApi, text = 'TAKSİ', color = '#f5b400', width = 0.62): void {
  b.mat('lamp', color).ao(1);
  slab(b, [[-0.075, 0.03], [0.075, 0.03], [0.055, 0.2], [0.03, 0.215], [-0.03, 0.215], [-0.055, 0.2]], width, 0.012);
  if (!b.detail) return;
  b.mat('plastic', '#1b1c1e').box(width * 0.92, 0.032, 0.19, { bevel: 0.006 });
  const h = 0.105, w = letteringWidth(text, h, { spacing: 0.2 }), k = Math.min(1, (width * 0.86) / w);
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.at({ y: 0.058, z: -0.0735, rx: 0.12, s: [k, 1, 1] }, (d) => lettering(d.mat('black'), text, h, { spacing: 0.2, weight: 0.17 })));
}

/** Light bar for police, ambulance or fire engine: left half and right half flash in turn (`led-blue`, `led-red`). */
export function sirenBar(b: ModelBuilderApi, width = 1.15, colors: readonly [string, string] = ['led-blue', 'led-red']): void {
  b.mat('plastic', '#1a1b1d').ao(0.9).box(width * 0.94, 0.04, 0.2, { y: 0.012, bevel: 0.008 }).box(0.16, 0.085, 0.21, { y: 0.02, bevel: 0.012 });
  [colors[1], colors[0]].forEach((material, i) => b.at({ x: (i ? -1 : 1) * (width / 4 + 0.03) }, (c) => {
    c.mat(material).ao(1);
    pod(c, [{ at: -width / 4 + 0.05, w: 0.15, h: 0.075, y: 0.09, n: 4 }, { at: -width / 4 + 0.09, w: 0.23, h: 0.095, y: 0.096, n: 4 }, { at: width / 4 - 0.09, w: 0.23, h: 0.095, y: 0.096, n: 4 }, { at: width / 4 - 0.05, w: 0.15, h: 0.075, y: 0.09, n: 4 }], { axis: 'x', segments: 12 });
  }));
  if (b.detail) b.mat('steel').box(0.03, 0.03, 0.16, { x: width * 0.42, y: -0.01 }).box(0.03, 0.03, 0.16, { x: -width * 0.42, y: -0.01 });
}

/** Single rotating beacon for service vehicles. */
export function beacon(b: ModelBuilderApi, material = 'led-amber', r = 0.065): void {
  b.mat('black').cylinder(r * 1.15, 0.035, { segments: 12 }).mat(material).lathe([[r, 0.035], [r, 0.12], [r * 0.7, 0.16], [0, 0.165]], { segments: b.detail ? 14 : 6, caps: false });
}

/** Closed luggage box with rounded edges, lying along the car. */
export function roofBox(b: ModelBuilderApi, length = 1.9, width = 0.8, tint = '#24262a'): void {
  bars(b, width * 1.5, [-length * 0.24, length * 0.24]);
  b.mat('plastic', tint).ao(1);
  pod(b, [{ at: -length / 2, y: 0.17, w: width * 0.7, h: 0.1, n: 4 }, { at: -length * 0.42, y: 0.2, w: width * 0.92, h: 0.24, n: 4 }, { at: -length * 0.1, y: 0.235, w: width, h: 0.33, n: 5 }, { at: length * 0.42, y: 0.235, w: width * 0.96, h: 0.32, n: 5 }, { at: length / 2, y: 0.22, w: width * 0.84, h: 0.24, n: 4 }], { segments: 18 });
  if (b.detail) b.mat('chrome').box(0.004, 0.025, 0.1, { x: width / 2 + 0.001, y: 0.21, z: 0.3 }).box(0.004, 0.025, 0.1, { x: width / 2 + 0.001, y: 0.21, z: -0.3 });
}

/** Cross bars on the roof at the given z. */
export function bars(b: ModelBuilderApi, width: number, at: readonly number[]): void {
  if (b.lod === 2) return;
  b.mat('steel');
  for (const z of at) b.box(width, 0.025, 0.05, { y: 0.045, z }).box(0.05, 0.06, 0.08, { x: width / 2 - 0.05, z }).box(0.05, 0.06, 0.08, { x: -width / 2 + 0.05, z });
}

/** Ladder lying flat along z. */
export function ladder(b: ModelBuilderApi, length: number, width = 0.42, rungs = Math.round(length / 0.28)): void {
  b.mat('steel').box(0.035, 0.07, length, { x: width / 2 }).box(0.035, 0.07, length, { x: -width / 2 });
  if (b.detail) for (let i = 0; i < rungs; i++) b.box(width, 0.025, 0.03, { y: 0.022, z: -length / 2 + ((i + 0.5) * length) / rungs });
}

/** Open roof rack with a low railing: rally cars, off-roaders, village vans. */
export function roofRack(b: ModelBuilderApi, width: number, length: number): void {
  b.mat('iron-black').ao(1);
  const [x, z] = [width / 2, length / 2], up = 0.16;
  const loop = (y: number): Vec3[] => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  b.tube(loop(0.06), 0.014, { segments: 5, closed: true });
  if (b.lod === 2) return;
  b.tube(loop(up), 0.012, { segments: 5, closed: true });
  const n = b.detail ? 7 : 3;
  for (let i = 0; i <= n; i++) b.box(width, 0.012, 0.03, { y: 0.056, z: -z + (length * i) / n });
  if (b.detail) for (const [px, pz] of [[-x, -z], [x, -z], [x, 0], [x, z], [-x, z], [-x, 0]] as const) b.cylinder(0.01, up + 0.02, { x: px, z: pz, segments: 5 });
}

/** Lettering on the flank, front or back that follows the bend of the metal: company names, door numbers. `at` = middle in wall coordinates. */
export function wallText(b: ModelBuilderApi, host: Host, at: Vec2, text: string, height: number, material = 'black', opts: { tint?: string; weight?: number; width?: number; side?: 1 | -1 } = {}): void {
  if (!b.detail) return;
  const { wall } = host.car, w = letteringWidth(text, height, { width: opts.width });
  const [px, py, pz] = wall.at(at[0], at[1]), n = normalAt(wall, at[0], at[1]);
  // Text is flat; on a gently bent flank a lift of a few millimetres keeps its ends out of the metal.
  const bend = [-1, 1].map((k) => {
    const q = wall.at(at[0] + (k * w) / 2, at[1]);
    return (q[0] - px) * n[0] + (q[2] - pz) * n[2];
  });
  const lift = 0.004 + Math.max(0, ...bend);
  const ry = Math.atan2(-n[0], -n[2]), rx = Math.asin(n[1]);
  // The left side of a car is a mirror image; letters are turned back so that they stay readable.
  b.at({ x: px + n[0] * lift, y: py + n[1] * lift, z: pz + n[2] * lift, ry }, (c) => c.at({ y: -height / 2, rx, s: [opts.side === -1 ? -1 : 1, 1, 1] }, (d) => lettering(d.mat(material, opts.tint), text, height, { align: 'centre', weight: opts.weight, width: opts.width })));
}
