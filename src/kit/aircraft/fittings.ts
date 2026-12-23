/** What sits on the skin: lamps, aerials, pitot tubes, registrations, airline names and emblems, cameras, searchlights. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { cross, dot } from '../model/helpers.ts';
import { lettering, letteringWidth } from '../vehicle/lettering.ts';
import { frame } from '../vehicle/surface.ts';
import { dip, type Paint } from '../boat/paint.ts';
import { coat, onFlank, type Body } from './body.ts';
import { across, strut, type Side } from './frame.ts';
import type { Wing } from './lifting.ts';

/* ------------------------------------------------------------ lamps */

/** Red lamp on the left wing tip, green on the right one, white behind: seen at any time of day. `r`, `l` = places of the tips. */
export function navigationLights(b: ModelBuilderApi, tip: Vec3, tail: Vec3 | null, size = 0.024): void {
  if (b.lod === 2) return;
  for (const side of [1, -1] as const) {
    const [x, y, z] = across(side, tip);
    b.mat(side > 0 ? 'led-green' : 'led-red').at({ x, y, z, s: [size, size * 0.8, size * 2] }, (c) => c.sphere(1, { y: -1, segments: 8 }));
    b.light([x + side * 0.2, y, z - 0.2], { color: side > 0 ? '#38ff80' : '#ff3322', intensity: 3, range: 4 });
  }
  if (tail) b.mat('led-white').at({ x: tail[0], y: tail[1], z: tail[2], s: size }, (c) => c.sphere(1, { y: -1, segments: 8 }));
}

/** White flash lamps and the red beacon. Nodes `strobe` and `beacon`: whoever wants them to blink switches `visible`. */
export function flashLights(b: ModelBuilderApi, beacon: Vec3 | null, strobes: readonly Vec3[] = [], size = 0.04): void {
  if (!b.detail) return;
  if (beacon) {
    dip(b, 'metal-painted#33373a').cylinder(size * 1.1, size * 0.5, { x: beacon[0], y: beacon[1] - size * 0.2, z: beacon[2], segments: 10 });
    b.node('beacon', [beacon[0], beacon[1] + size * 0.3, beacon[2]], (c) => c.mat('led-red').dome(size, { rise: size * 1.4, segments: 10 }));
  }
  if (strobes.length) b.node('strobe', [0, 0, 0], (c) => {
    c.mat('led-white');
    for (const [x, y, z] of strobes) c.at({ x, y, z, s: size * 0.7 }, (d) => d.sphere(1, { y: -1, segments: 6 }));
  });
}

/** Landing lamp behind a pane, looking forwards: lit at night. */
export function landingLight(b: ModelBuilderApi, at: Vec3, r = 0.07, shine = true): void {
  if (b.lod === 2) return;
  b.at({ x: at[0], y: at[1], z: at[2], rx: -Math.PI / 2 }, (c) => {
    dip(c, 'chrome').cylinder(r * 1.15, 0.02, { segments: 14 });
    c.mat('headlight').cylinder(r, 0.012, { y: 0.018, segments: 14 });
  });
  if (shine) b.light([at[0], at[1], at[2] - 0.3], { color: '#fff4dc', intensity: 90, range: 45, direction: [0, -0.16, -1], angle: 0.32 });
}

/* ------------------------------------------------------------ aerials and probes */

/** Whip, blade or hoop aerial standing on the skin at `at`. */
export function aerial(b: ModelBuilderApi, at: Vec3, kind: 'whip' | 'blade' | 'dome' = 'blade', size = 0.25): void {
  if (!b.detail) return;
  if (kind === 'whip') strut(dip(b, 'white'), at, [at[0], at[1] + size, at[2] + size * 0.45], 0.012, 0.008, { taper: 0.4, segments: 5 });
  else if (kind === 'blade') strut(dip(b, 'metal-painted#e4e6e7'), [at[0], at[1] - 0.02, at[2]], [at[0], at[1] + size, at[2] + size * 0.5], size * 0.55, 0.018, { taper: 0.5, segments: 6 });
  else dip(b, 'white').at({ x: at[0], y: at[1] - 0.01, z: at[2], s: [size * 0.6, size * 0.35, size] }, (c) => c.dome(1, { segments: 12 }));
}

/** L-shaped speed probe under a wing or on a nose. */
export function pitot(b: ModelBuilderApi, at: Vec3, l = 0.2): void {
  if (b.detail) dip(b, 'steel').tube([at, [at[0], at[1] - 0.12, at[2] - 0.02], [at[0], at[1] - 0.13, at[2] - l]], 0.008, { segments: 6, elbow: 0.03 });
}

/* ------------------------------------------------------------ letters and marks */

/** Where a flat drawing lies on a surface: `x` to the right for the reader, `y` up, both in metres. */
export type Place = (x: number, y: number) => { at: Vec3; out: Vec3 };

/** On the flank of a body, starting around `z`, `y`. Reads from the outside on both sides. */
export function flankPlace(body: Body, side: Side, z: number, y: number, slope = 0): Place {
  const v0 = body.v([z, y]), k = Math.abs(body.v([z, y + 0.01]) - v0) / 0.01 || 1;
  return (x, up) => {
    const at = z - side * x, p = body.at(at, v0 + (up + slope * side * -x) * k), q = onFlank(body, side, at, p[1]);
    return { at: across(side, p), out: q.out };
  };
}

/** On a fin: `up` metres above its root, `share` of the chord. The left side of a fin is its upper face. */
export function finPlace(fin: Wing, side: Side, up: number, share: number): Place {
  const middle = fin.middle(up, share)[2];
  return (x, y) => {
    const u = Math.min(fin.span, Math.max(0, up + y)), z = middle - side * x, nose = fin.middle(u, 0)[2];
    return fin.spot(u, Math.min(0.98, Math.max(0.01, (z - nose) / fin.chord(u))), side > 0 ? -1 : 1);
  };
}

/** Draws flat triangles onto a surface. `draw` gets the vertices of each piece in metres, x to the right for the reader. */
function lay(b: ModelBuilderApi, place: Place, lift: number, quads: ReadonlyArray<readonly Vec2[]>): void {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const q of quads) {
    const base = pos.length / 3, pts = q.map(([x, y]) => place(x, y));
    for (const { at, out } of pts) {
      pos.push(at[0] + out[0] * lift, at[1] + out[1] * lift, at[2] + out[2] * lift);
      nor.push(...out);
    }
    const [a, c, d] = [pts[0]!.at, pts[1]!.at, pts[2]!.at];
    const front = dot(cross([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]), pts[0]!.out) > 0;
    for (let i = 1; i < q.length - 1; i++) idx.push(base, base + (front ? i : i + 1), base + (front ? i + 1 : i));
  }
  if (idx.length) b.mesh(pos, idx, { normals: nor });
}

export interface TextOptions {
  paint?: Paint;
  weight?: number;
  width?: number;
  spacing?: number;
  /** Leans forwards like italic letters. */
  slant?: number;
  lift?: number;
}

/** Text on a curved skin, middle of the foot line at the origin of `place`. */
export function skinText(b: ModelBuilderApi, place: Place, text: string, h: number, o: TextOptions = {}): void {
  if (b.lod === 2) return;
  const quads: Vec2[][] = [];
  /** Takes the strokes instead of drawing them: every four corners are one stroke, from its start to its end. */
  const sheet = { lod: b.lod, mesh: (pos: ArrayLike<number>) => {
    for (let i = 0; i < pos.length; i += 12) {
      const p = [0, 1, 2, 3].map((k): Vec2 => [-pos[i + k * 3]! + (o.slant ?? 0) * (pos[i + k * 3 + 1]! - h / 2), pos[i + k * 3 + 1]!]) as [Vec2, Vec2, Vec2, Vec2];
      // A straight stroke would sink into a round skin.
      const [q0, q1, m] = [place(...p[0]).at, place(...p[1]).at, place((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2).at];
      const sag = Math.hypot(...m.map((v, k) => v - (q0[k]! + q1[k]!) / 2)), n = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(sag / (b.detail ? 0.002 : 0.012))))), mix = (a: Vec2, c: Vec2, t: number): Vec2 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
      for (let k = 0; k < n; k++) quads.push([mix(p[0], p[1], k / n), mix(p[0], p[1], (k + 1) / n), mix(p[3], p[2], (k + 1) / n), mix(p[3], p[2], k / n)]);
    }
  } } as unknown as ModelBuilderApi;
  lettering(sheet, text, h, { weight: o.weight ?? 0.17, ...(o.width ? { width: o.width } : {}), ...(o.spacing ? { spacing: o.spacing } : {}) });
  dip(b, o.paint ?? 'metal-painted#1d2024');
  lay(b, place, coat(b, 0.006) + (o.lift ?? 0), quads);
}

/** Registration on both flanks: Turkish ones are `TC-` and three letters. Middle of the foot line at `z`, `y`. */
export function registration(b: ModelBuilderApi, body: Body, text: string, z: number, y: number, h = 0.3, o: TextOptions = {}): void {
  for (const side of [1, -1] as const) skinText(b, flankPlace(body, side, z, y), text, h, o);
}

/** Registration under the left and on top of the right wing, as the rules ask for. `share` = place on the chord. */
export function wingRegistration(b: ModelBuilderApi, w: Wing, text: string, u: number, h: number, o: TextOptions = {}): void {
  const share = 0.36, nose = w.middle(u, share)[2];
  for (const side of [1, -1] as const) {
    const place: Place = (x, y) => {
      // Read from behind on top, from the front below: the letters stand with their feet at the trailing edge.
      const at = u + x, z = nose + h / 2 - y, s = w.spot(Math.max(0, Math.min(w.span, at)), Math.min(0.97, Math.max(0.03, (z - w.middle(at, 0)[2]) / w.chord(at))), side);
      return side > 0 ? s : { at: across(-1, s.at), out: across(-1, s.out) };
    };
    skinText(b, place, text, h, o);
  }
}

export type Emblem = 'gull' | 'tulip' | 'waves' | 'star' | 'bridge' | 'sun';

const S = (list: string): Vec2[] => list.split(' ').map((p) => p.split(',').map((v) => Number(v) / 100) as unknown as Vec2);
/** Convex pieces in a square of 1 x 1, middle at the origin. */
const EMBLEMS: Record<Exclude<Emblem, 'star' | 'sun'>, Vec2[][]> = {
  gull: [S('-50,6 -34,24 -30,10'), S('-34,24 -14,14 -6,-6 -30,10'), S('-14,14 0,4 4,-10 -6,-6'), S('0,4 16,26 22,12 4,-10'), S('16,26 36,34 34,22 22,12'), S('36,34 52,28 34,22'), S('-6,-6 4,-10 10,-22 -2,-14')],
  tulip: [S('0,50 11,24 8,-10 0,-20 -8,-10 -11,24'), S('-13,30 -12,-8 -4,-22 -20,-14 -26,8'), S('-13,30 -26,8 -36,38'), S('13,30 26,8 20,-14 4,-22 12,-8'), S('13,30 36,38 26,8'), S('-2,-22 2,-22 2,-50 -2,-50')],
  waves: [0, 1, 2].flatMap((k) => Array.from({ length: 10 }, (_, i): Vec2[] => {
    const x = (t: number): number => -0.5 + t / 10, y = (t: number): number => 0.24 - k * 0.24 + Math.sin(t * 1.25) * 0.075;
    return [[x(i), y(i) + 0.055], [x(i), y(i) - 0.055], [x(i + 1), y(i + 1) - 0.055], [x(i + 1), y(i + 1) + 0.055]];
  })),
  bridge: [S('-50,-14 -50,-22 50,-22 50,-14'), S('-30,30 -30,-40 -24,-40 -24,30'), S('24,30 24,-40 30,-40 30,30'), ...Array.from({ length: 8 }, (_, i): Vec2[] => {
    const x = (t: number): number => -0.27 + (0.54 * t) / 8, y = (t: number): number => -0.1 + 0.38 * (t / 4 - 1) ** 2;
    return [[x(i), y(i) + 0.03], [x(i), y(i) - 0.02], [x(i + 1), y(i + 1) - 0.02], [x(i + 1), y(i + 1) + 0.03]];
  }), S('-50,-14 -27,28 -27,20 -42,-14'), S('50,-14 42,-14 27,20 27,28')],
};

/** Sign of an invented airline, `size` metres high, on a fin or flank. */
export function emblem(b: ModelBuilderApi, place: Place, kind: Emblem, size: number, paint: Paint = 'white'): void {
  if (b.lod === 2) return;
  let parts: Vec2[][];
  if (kind === 'star' || kind === 'sun') {
    const n = kind === 'star' ? 5 : 12, inner = kind === 'star' ? 0.2 : 0.3, p = (r: number, i: number): Vec2 => [Math.sin((i / n) * Math.PI) * r, Math.cos((i / n) * Math.PI) * r];
    parts = Array.from({ length: n }, (_, i): Vec2[] => [p(inner, 2 * i - 1), [0, 0], p(inner, 2 * i + 1), p(0.5, 2 * i)]);
  } else parts = EMBLEMS[kind];
  dip(b, paint);
  lay(b, place, coat(b, 0.008), parts.map((q) => q.map(([x, y]): Vec2 => [x * size, y * size])));
}

/** Width of a text drawn with {@link skinText}. */
export const skinTextWidth = (text: string, h: number, o: TextOptions = {}): number => letteringWidth(text, h, { ...(o.width ? { width: o.width } : {}), ...(o.spacing ? { spacing: o.spacing } : {}) });

/** Small part on the skin: -z looks outwards, +y up along it. */
export function onSkin(b: ModelBuilderApi, p: { at: Vec3; out: Vec3 }, fn: (b: ModelBuilderApi) => void): void {
  b.at(frame(p.at, p.out), fn);
}

/* ------------------------------------------------------------ mission equipment */

/** Stabilised camera ball under a nose or a skid, as node `camera` that turns about y. Hangs from `at`. */
export function cameraBall(b: ModelBuilderApi, at: Vec3, r = 0.2, name = 'camera'): void {
  if (b.lod === 2) return;
  dip(b, 'metal-painted#3b3f43').cylinder(r * 0.55, r * 0.5, { x: at[0], y: at[1] - r * 0.4, z: at[2], segments: 12 });
  b.node(name, [at[0], at[1] - r * 1.3, at[2]], (c) => {
    dip(c, 'metal-painted#e7e8e6').sphere(r, { y: -r, segments: 18 });
    if (!c.detail) return;
    dip(c, 'metal-painted#2a2d30').cylinder(r * 1.02, r * 0.3, { y: r * 0.45, segments: 18, top: r * 0.8 });
    c.box(r * 0.34, r * 1.5, r * 1.1, { x: r * 0.98, y: -r * 0.8, bevel: r * 0.1 }).box(r * 0.34, r * 1.5, r * 1.1, { x: -r * 0.98, y: -r * 0.8, bevel: r * 0.1 });
    c.at({ x: r * 0.2, y: -r * 0.1, z: -r * 0.86, rx: -Math.PI / 2 }, (d) => d.mat('black').cylinder(r * 0.38, r * 0.16, { segments: 14 }).mat('glass-dark').cylinder(r * 0.33, r * 0.18, { segments: 14 }));
    c.at({ x: -r * 0.4, y: r * 0.1, z: -r * 0.8, rx: -Math.PI / 2 }, (d) => d.mat('black').cylinder(r * 0.2, r * 0.16, { segments: 10 }).mat('led-red', '#5a1410').cylinder(r * 0.15, r * 0.175, { segments: 10 }));
  });
}

/** Searchlight on a yoke, as node `searchlight`. Hangs from `at`, shines forwards and down. */
export function searchLamp(b: ModelBuilderApi, at: Vec3, r = 0.17): void {
  if (b.lod === 2) return;
  dip(b, 'metal-painted#33373a').cylinder(0.03, 0.12, { x: at[0], y: at[1] - 0.12, z: at[2], segments: 8 });
  b.node('searchlight', [at[0], at[1] - 0.12 - r, at[2]], (c) => {
    c.at({ rx: -Math.PI / 2 - 0.35 }, (d) => {
      dip(d, 'metal-painted#24272a').cylinder(r * 0.75, r * 1.7, { y: -r, top: r, segments: 16 });
      d.mat('headlight').cylinder(r * 0.9, 0.015, { y: r * 0.7, segments: 16 });
    });
    c.light([0, -0.2, -0.4], { color: '#f2f6ff', intensity: 260, range: 90, direction: [0, -0.7, -1], angle: 0.16 });
  });
}

/** Rescue hoist with hook on an arm that stands out from the side at `at`. */
export function hoist(b: ModelBuilderApi, at: Vec3, reach = 0.75, side: Side = 1): void {
  if (b.lod === 2) return;
  const end: Vec3 = [at[0] + side * reach, at[1] + 0.12, at[2]];
  strut(dip(b, 'metal-painted#d8a21c'), at, end, 0.11, 0.1);
  strut(b, [at[0], at[1] - 0.45, at[2]], [at[0] + side * reach * 0.6, at[1] + 0.05, at[2]], 0.06, 0.05);
  b.at({ x: end[0], y: end[1] - 0.05, z: end[2], rx: Math.PI / 2 }, (c) => c.cylinder(0.13, 0.32, { y: -0.16, segments: 14 }));
  dip(b, 'steel').cylinder(0.006, 0.5, { x: end[0], y: end[1] - 0.62, z: end[2], segments: 5 });
  b.at({ x: end[0], y: end[1] - 0.7, z: end[2], rx: Math.PI / 2 }, (c) => c.torus(0.04, 0.012, { segments: 10, sweep: 4.6 }));
}

