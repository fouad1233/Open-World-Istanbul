import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { dip, PALETTE, type Paint } from './paint.ts';

const LAMP = { red: '#ff3020', green: '#25e070', white: '#fff4d8' } as const;

/** Navigation lamp that glows at night. `real` adds a real light. */
export function navLight(b: ModelBuilderApi, at: Vec3, colour: 'red' | 'green' | 'white', o: { r?: number; real?: number } = {}): void {
  const r = o.r ?? 0.07;
  if (b.lod < 2) b.mat('iron-black').box(r * 2.6, 0.03, r * 2.6, { x: at[0], y: at[1] - 0.03, z: at[2] });
  b.mat('neon', LAMP[colour]).cylinder(r, r * 2.2, { x: at[0], y: at[1], z: at[2], segments: 6 });
  if (o.real) b.light([at[0], at[1] + r, at[2]], { color: LAMP[colour], intensity: o.real, range: 14 });
}

/** Red to port, green to starboard, white at the masthead and at the stern: the lights every vessel carries. */
export function navigationLights(b: ModelBuilderApi, o: { side: Vec3; mast: Vec3; stern: Vec3; second?: Vec3; r?: number }): void {
  const [x, y, z] = o.side;
  navLight(b, [x, y, z], 'green', { r: o.r, real: 6 });
  navLight(b, [-x, y, z], 'red', { r: o.r, real: 6 });
  navLight(b, o.mast, 'white', { r: o.r });
  navLight(b, o.stern, 'white', { r: o.r });
  if (o.second) navLight(b, o.second, 'white', { r: o.r });
}

/** Radar bar on its motor; the node (default `radar`) turns about +Y. */
export function radar(b: ModelBuilderApi, at: Vec3, o: { name?: string; span?: number } = {}): void {
  const span = o.span ?? 1.8;
  dip(b, PALETTE.white).cylinder(span * 0.09, span * 0.14, { x: at[0], y: at[1], z: at[2], segments: 8 });
  if (b.lod === 2) return;
  b.node(o.name ?? 'radar', [at[0], at[1] + span * 0.14, at[2]], (m) => dip(m, PALETTE.white).box(span, span * 0.07, span * 0.07, { bevel: 0.02 }).mat('plastic', '#3a5f8a').box(span * 0.9, span * 0.03, 0.01, { y: span * 0.02, z: -span * 0.038 }));
}

/** Steel mast with crosstrees, stays, aerials, radar and lamps. Foot at the origin. */
export function mast(b: ModelBuilderApi, o: { h?: number; r?: number; rake?: number; yard?: number; paint?: Paint; radar?: boolean; lamps?: number; stays?: ReadonlyArray<Vec3>; radarName?: string } = {}): void {
  const h = o.h ?? 6, r = o.r ?? 0.11, yard = o.yard ?? h * 0.32;
  b.at({ rx: o.rake ?? 0.06 }, (m) => {
    dip(m, o.paint ?? PALETTE.white).cylinder(r, h, { top: r * 0.45, segments: 8 });
    if (m.lod === 2) return;
    m.at(0, h * 0.74, 0, (t) => t.tube([[-yard, 0.1, 0], [0, 0, 0], [yard, 0.1, 0]], r * 0.35, { segments: 5 }));
    if (o.radar !== false) {
      m.box(0.5, 0.05, 0.7, { y: h * 0.52, z: -0.38 });
      radar(m, [0, h * 0.52 + 0.05, -0.45], { name: o.radarName });
    }
    for (let i = 0; i < (o.lamps ?? 2); i++) navLight(m, [0, h * (0.86 - i * 0.2), -r - 0.05], 'white', { r: 0.06 });
    if (!m.detail) return;
    m.mat('iron-black').tube([[yard * 0.7, h * 0.75, 0], [yard * 0.7, h * 0.75 + 1.6, 0]], 0.008, { segments: 3 }).tube([[-yard * 0.7, h * 0.75, 0], [-yard * 0.7, h * 0.75 + 1.1, 0]], 0.008, { segments: 3 });
    for (const s of o.stays ?? []) m.tube([[0, h * 0.93, 0], s], 0.01, { segments: 3 });
  });
}

/** Raked oval funnel: body, dark top, a ring band, whistle and rim. The classic ferry has an ochre one with a black top. */
export function funnel(b: ModelBuilderApi, o: { h?: number; w?: number; d?: number; rake?: number; body?: Paint; top?: Paint; band?: Paint; topShare?: number } = {}): void {
  const h = o.h ?? 6, w = o.w ?? 2.2, d = o.d ?? 3.2, rake = o.rake ?? 0.14, share = o.topShare ?? 0.3;
  const n = [28, 14, 8][b.lod]!;
  const ring = (y: number, k: number): Vec3[] => Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    return [(w / 2) * k * Math.cos(a), y, (d / 2) * k * -Math.sin(a) + y * rake] as const;
  });
  const skin = (y0: number, y1: number, k0: number, k1: number, inside = false): void => {
    const [p, q] = [ring(y0, k0), ring(y1, k1)];
    const pos = [...p, ...q].flat(), idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      inside ? idx.push(i, n + j, j, i, n + i, n + j) : idx.push(i, j, n + j, i, n + j, n + i);
    }
    b.mesh(pos, idx);
  };
  const cut = h * (1 - share);
  dip(b, o.body ?? PALETTE.ochre);
  if (o.band) {
    const [y0, y1] = [cut * 0.62, cut * 0.82];
    skin(0, y0, 1, 0.985);
    dip(b, o.band);
    skin(y0, y1, 0.985, 0.975);
    dip(b, o.body ?? PALETTE.ochre);
    skin(y1, cut, 0.975, 0.97);
  } else skin(0, cut, 1, 0.97);
  dip(b, o.top ?? PALETTE.black);
  skin(cut, h, 0.975, 0.955);
  if (b.lod === 2) {
    b.polygon(ring(h - 0.1, 0.94));
    return;
  }
  skin(h, h + 0.06, 0.99, 0.99);
  skin(h - 0.5, h + 0.06, 0.9, 0.93, true);
  b.mat('black').polygon(ring(h - 0.45, 0.92));
  const rim = [ring(h + 0.06, 0.93), ring(h + 0.06, 0.99)] as const;
  dip(b, o.top ?? PALETTE.black);
  for (let i = 0; i < n; i++) b.quad(rim[0][i]!, rim[1][i]!, rim[1][(i + 1) % n]!, rim[0][(i + 1) % n]!);
  if (!b.detail) return;
  b.mat('iron-black').tube([[0.25, h - 0.3, h * rake], [0.25, h + 0.35, (h + 0.5) * rake]], 0.09, { segments: 8 }).tube([[-0.25, h - 0.3, h * rake], [-0.25, h + 0.25, (h + 0.5) * rake]], 0.07, { segments: 8 });
  // Steam whistle on the front side, from the age when these ships still had steam.
  b.mat('brass').tube([[0, cut * 0.9, -d / 2 + cut * 0.9 * rake - 0.05], [0, cut * 0.9 + 0.7, -d / 2 + (cut * 0.9 + 0.7) * rake - 0.12]], 0.05, { segments: 6 });
}

/** Searchlight on a fork that looks to -Z. */
export function searchlight(b: ModelBuilderApi, o: { r?: number; paint?: Paint; real?: boolean } = {}): void {
  if (b.lod === 2) return;
  const r = o.r ?? 0.2;
  dip(b, o.paint ?? PALETTE.white).cylinder(0.04, r * 1.3, { segments: 6 });
  b.at({ y: r * 2.2, rx: -Math.PI / 2, z: r * 0.6 }, (m) => {
    m.lathe([[r * 0.5, 0], [r * 0.9, r * 0.4], [r, r * 1.2]], { segments: 12, caps: false });
    m.mat('headlight').lathe([[r * 0.96, r * 1.15], [0, r * 1.25]], { segments: 12, caps: false });
  });
  if (o.real) b.light([0, r * 2.2, -r], { color: '#f4f1e4', intensity: 400, range: 60, direction: [0, -0.12, -1], angle: 0.18 });
}

/** Dish and dome aerials of modern ships. */
export function satDome(b: ModelBuilderApi, o: { r?: number } = {}): void {
  const r = o.r ?? 0.4;
  dip(b, PALETTE.white).cylinder(r * 0.6, r * 0.5, { segments: 8 });
  const profile: Vec2[] = Array.from({ length: 7 }, (_, i) => { const a = -0.7 + (i / 6) * (Math.PI / 2 + 0.7); return [i === 6 ? 0 : r * Math.cos(a), r * 0.5 + r * 0.64 + r * Math.sin(a)]; });
  b.lathe(profile, { segments: 12, caps: false });
}
