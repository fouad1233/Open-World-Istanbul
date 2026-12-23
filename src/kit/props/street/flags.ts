import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { crescent } from './adverts.ts';
import { ngon, shape } from './shapes.ts';

const RED = '#c8102e';

/** Star and crescent on a red cloth, hoist edge at x = 0, hanging down from y = 0, blowing to +x; both sides. */
export function turkishFlag(b: ModelBuilderApi, h = 1.2, o: { wind?: number } = {}): void {
  const { wind = 0.12 } = o, w = h * 1.5;
  // The free end sinks a little and waves more than the hoist.
  const blow = (x: number, y: number, z: number): Vec3 => { const t = x / w; return [x * (1 - wind * 0.35 * t), y - wind * h * 0.8 * t * t, z + Math.sin(t * 7.5 + y * 0.6) * wind * h * 0.75 * t]; };
  b.warp(blow, (c) => {
    c.mat('fabric', RED);
    for (const s of [1, -1] as const) c.at(s > 0 ? {} : { ry: Math.PI }, (d) => {
      const z = -0.002;
      d.quad([s > 0 ? w : 0, -h, z], [s > 0 ? 0 : -w, -h, z], [s > 0 ? 0 : -w, 0, z], [s > 0 ? w : 0, 0, z]);
    });
    if (b.lod === 2) return;
    c.mat('fabric', '#f6f4ee');
    // Law of the flag, in units of its height: crescent radius 1/4 and 1/5, middles 1/16 apart, star radius 1/8.
    for (const s of [1, -1] as const) c.at(s > 0 ? {} : { ry: Math.PI }, (d) => {
      const u = (x: number): number => -s * x * h, z = -0.008;
      const moon = crescent(h * 0.25, 0.8, 0.25, b.detail ? 11 : 6).map(([p, q]): Vec2 => [u(0.5) + (s > 0 ? -p : p), q - h / 2]);
      shape(d, s > 0 ? moon.reverse() : moon, z);
      const star = Array.from({ length: 10 }, (_, i): Vec2 => { const a = Math.PI + (i * Math.PI) / 5, r = h * (i % 2 ? 0.0478 : 0.125); const [p, q] = [r * Math.cos(a), r * Math.sin(a)]; return [u(0.8) + (s > 0 ? -p : p), q - h / 2]; });
      shape(d, s > 0 ? star.reverse() : star, z);
    });
  }, { step: b.detail ? w / 7 : w / 3 });
}

/** Plain cloth of any colour that hangs and blows like `turkishFlag`. */
export function plainFlag(b: ModelBuilderApi, h: number, colors: readonly string[], wind = 0.12): void {
  const w = h * 1.5, k = h / colors.length;
  b.warp((x, y, z) => { const t = x / w; return [x, y - wind * h * 0.8 * t * t, z + Math.sin(t * 7.5 + y * 0.6) * wind * h * 0.75 * t]; }, (c) => colors.forEach((color, i) => c.mat('fabric', color).card(w, k, { x: w / 2, y: -k * (i + 1) })), { step: w / 5 });
}

/** Flag pole with a flag at the top; `h` up to 60 m for the giants on the hills. */
export function flagPole(b: ModelBuilderApi, o: { h?: number; flag?: number; colors?: readonly string[] | 'turkey'; wind?: number } = {}): void {
  const { h = 9, colors = 'turkey', wind } = o, flag = o.flag ?? h * 0.17, r = 0.035 + h * 0.0045;
  b.collideCylinder(r * 1.5, Math.min(h, 5));
  b.mat('metal-painted', '#e4e6e5').cylinder(r, h, { top: r * 0.45, segments: b.detail ? 12 : 5, caps: false });
  if (b.lod < 2) b.mat('gold').sphere(r * 0.9, { y: h - 0.02, segments: 8 });
  if (b.detail) { b.mat('concrete').box(r * 10, 0.12, r * 10, { bevel: 0.02 }).mat('steel').cylinder(r * 1.8, 0.16, { y: 0.12, segments: 12 }); b.box(0.03, 0.14, 0.05, { x: r, y: 1.2 }).cylinder(0.004, h - 1.4, { x: r + 0.03, y: 1.2, segments: 4, caps: false }); }
  b.at(r * 0.6, h - 0.12, 0, (c) => (colors === 'turkey' ? turkishFlag(c, flag, { wind }) : plainFlag(c, flag, colors, wind)));
}

/** Cord with small flags between two points of the current frame: national days, wedding streets, shop openings. */
export function flagString(b: ModelBuilderApi, from: Vec3, to: Vec3, o: { sag?: number; step?: number; kind?: 'turkey' | 'pennants'; colors?: readonly string[] } = {}): void {
  const { sag = 0.5, step = 0.42, kind = 'turkey', colors = ['#c8102e', '#f2f2ee', '#1c5f9a', '#e3ae1b', '#2c7a4b'] } = o;
  if (b.lod === 2) return;
  const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], length = Math.hypot(dx, dz), n = Math.max(1, Math.floor(length / step) * (b.detail ? 1 : 0.5)), yaw = Math.atan2(dz, -dx);
  b.mat('rubber').cable(from, to, sag, 0.004, b.detail ? 10 : 4);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, y = from[1] + dy * t - sag * 4 * t * (1 - t), s = b.detail ? 1 : 1.6;
    b.at({ x: from[0] + dx * t, y, z: from[2] + dz * t, ry: yaw, rx: 0.12 * Math.sin(i * 2.3) }, (c) => {
      if (kind === 'pennants') {
        c.mat('fabric', colors[i % colors.length]);
        const [w, h] = [0.12 * s, 0.3 * s];
        c.tri([w, 0, 0], [0, -h, 0], [-w, 0, 0]).tri([-w, 0, 0], [0, -h, 0], [w, 0, 0]);
        return;
      }
      c.mat('fabric', RED).card(0.21 * s, 0.31 * s, { y: -0.31 * s });
      if (!c.detail) return;
      c.mat('fabric', '#f6f4ee');
      for (const ry of [0, Math.PI]) c.at({ ry, y: -0.15 }, (d) => { shape(d, crescent(0.055, 0.8, 0.25, 6).map(([u, v]): Vec2 => [-v, u + 0.02]), -0.003); shape(d, ngon(5, 0.024, Math.PI / 2, 0, -0.055), -0.003); });
    });
  }
}

/** Cord with coloured bulbs between two points: tea gardens, summer cinemas, night markets. */
export function bulbString(b: ModelBuilderApi, from: Vec3, to: Vec3, o: { sag?: number; step?: number; colors?: readonly string[]; light?: boolean } = {}): void {
  const { sag = 0.5, step = 0.5, colors = ['#ffd58a'], light = true } = o;
  if (b.lod === 2) return;
  const d: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], n = Math.max(1, Math.round(Math.hypot(...d) / step));
  b.mat('rubber').cable(from, to, sag, 0.006, b.detail ? 10 : 4);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, y = from[1] + d[1] * t - sag * 4 * t * (1 - t);
    b.mat('lamp', colors[i % colors.length]);
    b.sphere(0.035, { x: from[0] + d[0] * t, y: y - 0.085, z: from[2] + d[2] * t, segments: b.detail ? 6 : 4 });
  }
  if (light) b.light([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - sag - 0.2, (from[2] + to[2]) / 2], { color: colors[0], intensity: 40, range: 9, when: 'night' });
}

export const FLAGS: PropSet = {
  'flag-pole': { about: 'flag pole 9 m with the Turkish flag', build: (b) => flagPole(b), breaksAt: 12, mass: 90, tags: ['flag'] },
  'flag-pole-giant': { about: 'giant flag on a 45 m pole, as on the hills of the Bosphorus', build: (b) => flagPole(b, { h: 45, flag: 9 }), mass: 6000, tags: ['flag', 'landmark'] },
  'flag-string': { about: 'cord with small Turkish flags, 8 m along x at 5 m height', build: (b) => flagString(b, [4, 5, 0], [-4, 5, 0]), tags: ['flag', 'overhead'] },
  bunting: { about: 'cord with coloured pennants, 8 m along x at 4.5 m height', build: (b) => flagString(b, [4, 4.5, 0], [-4, 4.5, 0], { kind: 'pennants', step: 0.3 }), tags: ['flag', 'overhead'] },
  'bulb-string': { about: 'cord with warm bulbs, 8 m along x at 3.6 m height', build: (b) => bulbString(b, [4, 3.6, 0], [-4, 3.6, 0]), tags: ['light', 'overhead'] },
  'bulb-string-coloured': { about: 'cord with coloured bulbs, 8 m along x at 3.6 m height', build: (b) => bulbString(b, [4, 3.6, 0], [-4, 3.6, 0], { colors: ['#ff5a3c', '#ffd23c', '#4fd06a', '#4aa8ff'] }), tags: ['light', 'overhead'] },
};
