import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { bar, stack } from './shapes.ts';

export interface TunnelPortalOptions {
  /** Clear width and height of one tube. */
  w?: number;
  h?: number;
  tubes?: 1 | 2;
  /** Wall between two tubes. */
  gap?: number;
  /** `concrete` plain wall with wings, `stone` old railway portal with cornice, `hood` slanted collar that stands out of the hill. */
  style?: 'concrete' | 'stone' | 'hood';
  /** Metres of lined tube behind the face; dark at the end. */
  depth?: number;
  name?: string;
  /** Lane lights above each tube: `red` closed, `green` open. */
  signals?: ReadonlyArray<'red' | 'green'>;
  /** Wall above and beside the openings. */
  cover?: number;
}

/** Outline of a horseshoe tube, from the right foot over the crown to the left foot. */
function tube(w: number, h: number, n: number): Vec2[] {
  const r = w / 2, spring = Math.max(0.2, h - r * 0.85), rise = h - spring;
  return [[r, 0], ...Array.from({ length: n + 1 }, (_, i): Vec2 => [r * Math.cos((Math.PI * i) / n), spring + rise * Math.sin((Math.PI * i) / n)]), [-r, 0]];
}

/** Tunnel portal with lined, lit tubes behind it. The road enters at z = 0 along +Z; the face looks to -Z. */
export function tunnelPortal(b: ModelBuilderApi, opts: TunnelPortalOptions = {}): void {
  const { w = 10.5, h = 6.6, tubes = 2, gap = 4, style = 'concrete', depth = 40, name, signals = [], cover = style === 'stone' ? 2.4 : 3.2 } = opts;
  const step = w + gap, middles = tubes === 2 ? [step / 2, -step / 2] : [0], total = (tubes - 1) * step + w, half = total / 2 + cover, top = h + cover;
  const curve = tube(w, h, [14, 8, 4][b.lod]!), stone = style === 'stone', t = style === 'hood' ? 0.8 : 1.2;
  b.mat(stone ? 'ashlar-rough' : 'concrete', stone ? undefined : '#b9b5ab');
  // Upright plate: the outline is given as (x, -y) because a quarter turn puts it on its feet.
  const upright = (outline: readonly Vec2[], thick: number, z = 0): void => {
    b.at({ z, rx: Math.PI / 2 }, () => b.extrude(outline.map(([x, y]): Vec2 => [x, -y]), thick));
  };
  if (style === 'hood') {
    // Collars cut on a slant: the crown stands back.
    for (const x of middles) {
      const out = tube(w + 1.6, h + 0.8, [14, 8, 4][b.lod]!), front = (p: Vec2): number => -5 + p[1] * 0.9;
      const at = (p: Vec2, z: number): Vec3 => [x + p[0], p[1], z];
      for (let i = 1; i < curve.length; i++) {
        const [a, c, oa, oc] = [curve[i - 1]!, curve[i]!, out[i - 1]!, out[i]!];
        b.quad(at(oa, front(oa)), at(oc, front(oc)), at(oc, 3), at(oa, 3));
        b.quad(at(c, front(c)), at(a, front(a)), at(a, 3), at(c, 3));
        b.quad(at(a, front(a)), at(c, front(c)), at(oc, front(oc)), at(oa, front(oa)));
      }
    }
    b.collideBox(gap > 1 && tubes === 2 ? gap - 0.2 : 0.5, h, 6);
  } else {
    const holes = middles.flatMap((x) => curve.map(([px, py]): Vec2 => [x + px, py]));
    // One outline around everything: over the top to the left, then back along the feet and around the tubes.
    upright([[half, 0], [half, top], [-half, top], [-half, 0], ...holes.reverse()], t);
    b.collideBox(cover, top, t, { x: half - cover / 2, z: t / 2 }).collideBox(cover, top, t, { x: -half + cover / 2, z: t / 2 });
    if (tubes === 2) b.collideBox(gap, h, t, { z: t / 2 });
    b.collideBox(half * 2, cover, t, { y: h, z: t / 2 });
    b.box(half * 2 + 0.5, 0.45, t + 0.5, { y: top, z: t / 2, bevel: 0.06 });
    if (stone && b.lod < 2) portalStone(b, middles, curve, half, top);
    // Wings hold the cutting; they fall away from the portal.
    for (const k of [-1, 1]) b.at({ x: k * (half - 0.25), rz: Math.PI / 2 }, () => b.extrude([[0, 0], [top, 0], [top * 0.4, -9], [0, -9]], 0.5, { y: -0.25 }));
    b.mirrorX(() => b.collideBox(0.5, top * 0.6, 9, { x: half - 0.25, z: -4.5 }));
  }
  middles.forEach((x, i) => b.at({ x }, () => lining(b, curve, w, h, depth, stone, signals[i])));
  if (name && b.lod < 2) {
    const len = Math.min(half * 1.6, name.length * 0.75 + 0.6);
    if (stone) b.mat('limestone-pale').box(len + 0.4, 1.3, 0.12, { y: h + cover * 0.32 - 0.1, z: -0.06 }).sign(name, len, 1.1, { y: h + cover * 0.32, z: -0.13, background: '#d8cfb8', color: '#3a332a', font: 'serif', glow: 0.1 });
    else b.at({ y: h + cover * 0.38, z: style === 'hood' ? -0.6 : -0.05 }, () => b.mat('metal-painted', '#e3e6e6').text(name, 0.95, { depth: 0.1, align: 'center' }));
  }
}

function portalStone(b: ModelBuilderApi, middles: readonly number[], curve: readonly Vec2[], half: number, top: number): void {
  b.mat('limestone', '#c2b698');
  for (const x of middles) for (let i = 1; i < curve.length; i++) {
    // Wedge stones of alternating length.
    const a = curve[i - 1]!, c = curve[i]!, k = i % 2 ? 1.14 : 1.1, grow = (p: Vec2): Vec2 => [p[0] * k, p[1] * (1 + (k - 1) * 0.9)];
    const oa = grow(a), oc = grow(c), at = (p: Vec2, z: number): Vec3 => [x + p[0], p[1], z];
    b.quad(at(a, -0.12), at(c, -0.12), at(oc, -0.12), at(oa, -0.12)).quad(at(oa, -0.12), at(oc, -0.12), at(oc, 0.02), at(oa, 0.02)).quad(at(c, -0.12), at(a, -0.12), at(a, 0.02), at(c, 0.02));
  }
  for (const k of [-1, 1]) stack(b, [{ y: 0, x: k * (half - 0.7), z: -0.1, w: 1.5, d: 0.7 }, { y: top + 0.9, x: k * (half - 0.7), z: -0.1, w: 1.3, d: 0.5 }]);
  b.box(half * 2, 0.3, 0.3, { y: top - 0.7, z: -0.1 });
}

function lining(b: ModelBuilderApi, curve: readonly Vec2[], w: number, h: number, depth: number, stone: boolean, signal?: 'red' | 'green'): void {
  const at = (p: Vec2, z: number): Vec3 => [p[0], p[1], z];
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1]!, c = curve[i]!, wall = !stone && Math.min(a[1], c[1]) < h * 0.45;
    if (stone) b.mat('brick-old', '#6d5a4c');
    else if (wall) b.mat('tile-white', '#cfd3cf');
    else b.mat('concrete-dark');
    b.quad(at(c, 0.02), at(a, 0.02), at(a, depth), at(c, depth));
  }
  b.mat('asphalt').box(w, 0.1, depth, { y: -0.1, z: depth / 2, skip: 'b' });
  b.collideBox(w, 0.4, depth, { y: -0.4, z: depth / 2 });
  for (const k of [-1, 1]) {
    b.collideBox(0.6, h, depth, { x: k * (w / 2 + 0.25), z: depth / 2 });
    if (b.lod < 2 && !stone) b.mat('kerb').box(0.8, 0.2, depth, { x: k * (w / 2 - 0.4), z: depth / 2 });
  }
  b.mat('black').polygon(curve.map((p) => at(p, depth)).reverse());
  if (b.lod === 2) return;
  if (stone) {
    b.light([0, h - 1, 6], { color: '#ffcf90', intensity: 60, range: 14 });
    return;
  }
  const n = Math.floor(depth / 5);
  b.mat('led-amber', '#ffc476').instances(Array.from({ length: n * 2 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * w * 0.27, y: h * 0.86, z: 2 + Math.floor(i / 2) * 5 })), () => b.box(0.3, 0.12, 2.2));
  for (const z of [4, 16, 28]) if (z < depth) b.light([0, h * 0.8, z], { color: '#ffc476', intensity: 130, range: 18, when: 'always' });
  if (b.detail) {
    // Jet fans below the crown.
    for (const x of [-1.3, 1.3]) b.mat('steel').at({ x, y: h - 1.35, z: 9, rx: Math.PI / 2 }, () => b.cylinder(0.5, 3, { segments: 14, caps: false }).mat('black').cylinder(0.44, 2.9, { y: 0.05, segments: 14 }));
    b.mat('steel');
    for (const x of [-1.3, 1.3]) for (const z of [9.5, 11.5]) bar(b, [x, h - 0.9, z], [x, h - 0.1, z], 0.06);
  }
  if (signal) {
    const lanes = Math.max(1, Math.round(w / 4));
    for (let i = 0; i < lanes; i++) b.at({ x: ((i + 0.5) / lanes - 0.5) * (w - 2), y: h - 1.75, z: 0.6 }, () => {
      b.mat('black').box(0.95, 0.95, 0.2).box(0.08, 1.9, 0.08, { y: 0.4, z: 0.05 }).mat(signal === 'red' ? 'led-red' : 'led-green');
      if (signal === 'red') for (const k of [-1, 1]) bar(b, [k * 0.3, 0.17, -0.12], [-k * 0.3, 0.78, -0.12], 0.1, 0.06);
      else {
        b.box(0.12, 0.6, 0.05, { y: 0.2, z: -0.12 });
        for (const k of [-1, 1]) bar(b, [0, 0.2, -0.12], [k * 0.27, 0.48, -0.12], 0.1, 0.06);
      }
    });
  }
}
