/** Small parts bolted to the outside: mirrors, wipers, exhausts, roof rails, aerials, spoilers. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { Panels } from './body.ts';
import { lerp } from './curve.ts';
import type { BodyWall } from './shell.ts';
import { ink, pod, slab } from './forms.ts';
import { bead, normalAt, onSurface } from './surface.ts';

export type MirrorStyle = 'modern' | 'round' | 'sport' | 'van' | 'square' | 'none';

/** Door mirror at the front corner of the side glass; draw it inside the front door. Mirrored by the caller for the left side. */
export function doorMirror(b: ModelBuilderApi, p: Panels, style: MirrorStyle = 'modern', paint = 'paint'): void {
  if (style === 'none' || b.lod === 2) return;
  const g = p.car.glass, foot = g.at(p.glassFrontU + 0.05, 0.01);
  b.at(foot[0], foot[1], foot[2] + 0.02, (c) => {
    if (style === 'round') {
      c.mat('chrome').tube([[-0.01, -0.03, 0], [0.05, 0.05, -0.01], [0.09, 0.07, -0.01]], 0.007, { segments: 6 });
      c.at({ x: 0.13, y: 0.03, z: -0.03 }, (d) => {
        pod(d, [{ at: 0, w: 0.01, h: 0.01, y: 0.055 }, { at: 0.012, w: 0.08, h: 0.08, y: 0.055 }, { at: 0.04, w: 0.115, h: 0.115, y: 0.055 }, { at: 0.05, w: 0.118, h: 0.118, y: 0.055 }], { segments: 16 });
      });
      return;
    }
    if (style === 'van') {
      c.mat('plastic', '#1b1c1e').tube([[-0.03, 0.05, 0], [0.1, 0.07, -0.02]], 0.018, { segments: 6 }).tube([[-0.03, 0.26, 0], [0.1, 0.26, -0.02]], 0.014, { segments: 6 });
      pod(c, [{ at: -0.07, x: 0.18, y: 0.17, w: 0.13, h: 0.26, n: 5 }, { at: -0.04, x: 0.18, y: 0.17, w: 0.19, h: 0.34, n: 5 }, { at: 0.025, x: 0.18, y: 0.17, w: 0.2, h: 0.35, n: 6 }], { segments: 16 });
      c.mat('chrome').box(0.165, 0.2, 0.004, { x: 0.18, y: 0.12, z: 0.026 }).box(0.165, 0.085, 0.004, { x: 0.18, y: 0.02, z: 0.026 });
      return;
    }
    if (style === 'square') {
      c.mat('black').ao(1).tube([[-0.02, 0.015, 0], [0.04, 0.03, -0.005], [0.075, 0.05, -0.01]], 0.013, { segments: 6 });
      c.at({ x: 0.125, y: 0.018, ry: -0.12 }, (d) => ink(d, paint).box(0.155, 0.1, 0.05, { bevel: 0.016 }).mat('chrome').box(0.13, 0.076, 0.004, { y: 0.012, z: 0.026 }));
      return;
    }
    const sport = style === 'sport', w = sport ? 0.17 : 0.2, h = sport ? 0.1 : 0.135;
    c.mat('plastic', '#17181a');
    pod(c, [{ at: -0.02, y: 0.028, w: 0.075, h: 0.055, n: 4 }, { at: 0.07, y: 0.045, w: 0.05, h: sport ? 0.03 : 0.045, n: 4 }], { axis: 'x', segments: 8 });
    c.mat(paint);
    // Housing: a rounded shell that is fuller towards the front.
    c.at({ x: 0.065 + w / 2, y: 0.075, ry: -0.14 }, (d) => {
      pod(d, [
        { at: -0.095, w: w * 0.35, h: h * 0.3, x: -0.01 }, { at: -0.085, w: w * 0.66, h: h * 0.6, x: -0.006, n: 2.6 }, { at: -0.05, w: w * 0.92, h: h * 0.92, n: 3.2 },
        { at: 0, w, h, n: 3.8 }, { at: 0.045, w: w * 0.99, h: h * 0.98, n: 4 },
      ], { segments: 12, open: true });
      d.mat('black');
      pod(d, [{ at: 0.045, w: w * 0.99, h: h * 0.98, n: 4 }, { at: 0.041, w: w * 0.9, h: h * 0.88, n: 4 }], { segments: 12, open: true });
      d.mat('chrome');
      pod(d, [{ at: 0.028, w: w * 0.9, h: h * 0.88, n: 4 }, { at: 0.036, w: w * 0.9, h: h * 0.88, n: 4 }], { segments: 12 });
    });
  });
}

/** Two wipers parked at the foot of the windscreen. `reach` = length of the blades. */
export function wipers(b: ModelBuilderApi, p: Panels, reach = 0.58, count = 2): void {
  if (!b.detail) return;
  const g = p.car.glass;
  const at = (x: number, f: number, lift: number): Vec3 => {
    const [u, v] = g.screen(Math.abs(x), f), q = g.at(u, v), n = normalAt(g, u, v);
    return [Math.sign(x || 1) * q[0] + Math.sign(x || 1) * n[0] * lift, q[1] + n[1] * lift, q[2] + n[2] * lift];
  };
  b.mat('black').ao(1);
  for (let i = 0; i < count; i++) {
    const x0 = count === 1 ? 0.1 : i === 0 ? -0.62 : 0.02, x1 = x0 + reach;
    const blade = Array.from({ length: 5 }, (_, k) => at(lerp(x0, x1, k / 4), 0.075 + 0.02 * Math.sin((k / 4) * Math.PI), 0.012));
    b.tube(blade, 0.006, { segments: 4 });
    const foot = at(x0 + 0.06, 0.0, 0.02);
    b.tube([[foot[0], foot[1] - 0.01, foot[2] - 0.03], at(x0 + reach * 0.3, 0.05, 0.026), at(x0 + reach * 0.52, 0.092, 0.018)], 0.007, { segments: 5 });
  }
}

/** Wipers on the windscreen of a box body, parked side by side at height y. */
export function wipersOn(b: ModelBuilderApi, wall: BodyWall, y: number, reach = 0.8): void {
  if (!b.detail) return;
  const at = (x: number, h: number, lift: number): Vec3 => {
    const [u, v] = wall.nose(Math.abs(x), h), q = wall.at(u, v), n = normalAt(wall, u, v), s = Math.sign(x || 1);
    return [s * (q[0] + n[0] * lift), q[1] + n[1] * lift, q[2] + n[2] * lift];
  };
  b.mat('black').ao(1);
  for (const x0 of [-reach - 0.05, 0.05]) {
    b.tube([0, 0.33, 0.67, 1].map((t) => at(x0 + reach * t, y + 0.05 + 0.05 * t, 0.014)), 0.009, { segments: 4 });
    b.tube([at(x0 + 0.05, y - 0.05, 0.02), at(x0 + reach * 0.3, y + 0.02, 0.03), at(x0 + reach * 0.55, y + 0.075, 0.022)], 0.009, { segments: 5 });
  }
}

/** Exhaust tips under the tail at the given x; `style` sets number and shape. Leaves anchors `exhaust.l` / `exhaust.r`. */
export function exhausts(b: ModelBuilderApi, p: Panels, at: { x: number; y: number }, style: 'single' | 'pair' | 'twin' | 'square' | 'hidden' = 'single', r = 0.032): void {
  const { x, y } = at, z = p.car.tailAt(y);
  const pipe = (c: ModelBuilderApi, px: number): void => {
    c.at({ x: px, y, z: z - 0.1, rx: Math.PI / 2 }, (d) => {
      const flat: Vec3 = style === 'square' ? [1.35, 1, 0.85] : [1, 1, 1];
      d.at({ s: flat }, (e) => {
        e.mat('chrome').lathe([[r * 0.94, 0], [r, 0.05], [r, 0.122], [r * 0.93, 0.128], [r * 0.86, 0.12]], { segments: 14, caps: false });
        e.mat('black').ao(0.3).lathe([[r * 0.86, 0.12], [r * 0.82, 0.02], [0, 0.02]], { segments: 14, caps: false });
      });
    });
  };
  if (style !== 'hidden' && b.detail) {
    if (style === 'single') pipe(b, x);
    else b.mirrorX((c) => {
      pipe(c, x);
      if (style === 'twin') pipe(c, x + r * 2.3);
    });
  }
  b.anchor(style === 'single' ? 'exhaust' : 'exhaust.r', [x, y, z + 0.03], Math.PI);
  if (style !== 'single') b.anchor('exhaust.l', [-x, y, z + 0.03], Math.PI);
}

/** Longitudinal rails on the roof. */
export function roofRails(b: ModelBuilderApi, p: Panels, z0: number, z1: number, material = 'steel'): void {
  if (b.lod === 2) return;
  const { roof, shape } = p.car, x = shape.width * 0.31;
  b.mirrorX((c) => {
    const y = (z: number): number => roof.height(x, z);
    ink(c, material).tube([[x, y(z0) - 0.01, z0], [x, y(z0 + 0.09) + 0.042, z0 + 0.09], ...[0.25, 0.5, 0.75].map((t): Vec3 => [x, y(lerp(z0, z1, t)) + 0.046, lerp(z0, z1, t)]), [x, y(z1 - 0.09) + 0.042, z1 - 0.09], [x, y(z1) - 0.01, z1]], 0.014, { segments: 6 });
  });
}

/** Aerial on the roof: a shark fin or a whip. */
export function aerial(b: ModelBuilderApi, p: Panels, z: number, style: 'fin' | 'whip' = 'fin', x = 0): void {
  if (!b.detail) return;
  const y = p.car.roof.height(x, z);
  b.at(x, y - 0.004, z, (c) => {
    if (style === 'fin') {
      c.mat('paint');
      slab(c, [[-0.075, 0], [0.06, 0], [0.062, 0.05], [0.045, 0.054], [-0.02, 0.022]], 0.03, 0.006);
    } else c.mat('black').cylinder(0.014, 0.02, { segments: 8 }).tube([[0, 0.01, 0], [0, 0.2, 0.16], [0, 0.34, 0.31]], 0.0035, { segments: 4 });
  });
}

/** Lip or small wing along the rear edge of the boot (`boot`) or above the rear window (`roof`), `width` metres wide. */
export function tailSpoiler(b: ModelBuilderApi, p: Panels, where: 'boot' | 'roof', width: number, chord = 0.12, rise = 0.03, material = 'paint'): void {
  if (b.lod === 2) return;
  const { wall, glass, deck, roof } = p.car, n = b.lod === 0 ? 8 : 3;
  const edge = Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const x = (width * i) / n / 2;
    if (where === 'boot') {
      const q = wall.rim(wall.rear(x, 9)[0]);
      return [x, deck.height(x, q[2]), q[2] + 0.015];
    }
    const q = glass.rim(glass.backlight(x, 0.98)[0]);
    return [x, roof.height(x, q[2]) - 0.006, q[2]];
  });
  b.mirrorX((c) => {
    ink(c, material);
    // Section in (z, y): grows out of the surface and ends in a sharp edge.
    const section = (x: number, y: number, z: number, t: number): Vec3[] => {
      const k = 1 - 0.55 * t ** 3;
      const h = (dz: number): number => (where === 'boot' ? deck.height(x, z + dz) - y : 0);
      return where === 'boot'
        ? [[x, y + h(-chord * k) - 0.004, z - chord * k], [x, y + rise * k, z + 0.012], [x, y + rise * k - 0.012, z + 0.018], [x, y - 0.02, z - 0.004]]
        : [[x, y + 0.004, z - 0.05], [x, y + 0.012 + rise * 0.2, z + chord * k * 0.5], [x, y - 0.01 * t, z + chord * k], [x, y - 0.026, z + chord * k - 0.01], [x, y - 0.05, z + 0.01]];
    };
    const rows = edge.map(([x, y, z], i) => section(x, y, z, i / n));
    const pos = rows.flat(2), idx: number[] = [], m = rows[0]!.length;
    for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) {
      const q = i * m + k;
      idx.push(q, q + 1, q + m + 1, q, q + m + 1, q + m);
    }
    c.mesh(pos, idx);
    c.polygon([...rows[n]!]);
  });
}

/** Rubber flap behind a wheel. */
export function mudFlaps(b: ModelBuilderApi, p: Panels, axles: ReadonlyArray<0 | 1> = [0, 1]): void {
  if (!b.detail) return;
  const s = p.car.shape;
  b.mirrorX((c) => {
    for (const axle of axles) {
      const size = axle === 0 ? s.wheel : (s.rearWheel ?? s.wheel), z = (axle === 0 ? s.frontAxle : s.rearAxle) + p.car.arch[axle] - 0.01;
      c.mat('rubber').box(size.width + 0.05, size.radius * 0.75, 0.008, { x: s.width / 2 - s.tuck - size.width / 2, y: size.radius * 0.28, z });
    }
  });
}

/** Rub strips on both bumpers. */
export function bumperStrip(b: ModelBuilderApi, p: Panels, end: 'nose' | 'tail', y: number, reach: number, material = 'plastic', tint: string | undefined = '#1a1b1d', width = 0.05): void {
  if (b.lod === 2) return;
  const { wall } = p.car, n = b.lod === 0 ? 14 : 4;
  b.mirrorX((c) => {
    c.mat(material, tint);
    const line = Array.from({ length: n + 1 }, (_, i): Vec2 => (end === 'nose' ? wall.nose((reach * i) / n, y) : wall.tail((reach * i) / n, y)));
    bead(c, wall, line, [[-width / 2, 0], [-width * 0.4, 0.014], [width * 0.4, 0.014], [width / 2, 0]], { closed: false });
  });
}

export interface BumperOptions {
  height?: number;
  /** How far it stands off the body. */
  depth?: number;
  material?: string;
  /** Material of a bright strip along the middle. */
  insert?: string;
}

/** Bumper of an older car: a beam that stands off the body and ends `reach` metres around the corner, in front of the wheel arch. */
export function standingBumper(b: ModelBuilderApi, p: Panels, end: 'nose' | 'tail', y: number, reach: number, opts: BumperOptions = {}): void {
  if (b.lod === 2) return;
  const { wall } = p.car, h = (opts.height ?? 0.125) / 2, depth = opts.depth ?? 0.06, u0 = wall[end](0, y)[0];
  // Few points along the straight, many around the corner.
  const bends = wall.lines(b.lod === 0 ? 0.2 : 0.5).u.map((u) => Math.abs(u - u0)).filter((a) => a > 0.02 && a < reach - 0.02).sort((a, c) => a - c);
  const line = [0, ...bends, reach].map((a): Vec2 => wall[end](a, y));
  b.mirrorX((c) => {
    ink(c, opts.material ?? 'plastic#1a1b1d').ao(1);
    bead(c, wall, line, [[-h, -0.02], [-h, depth * 0.8], [-h * 0.75, depth], [h * 0.75, depth], [h, depth * 0.8], [h, -0.02]], { closed: false });
    onSurface(c, wall, ...line.at(-1)!, (d) => d.box(0.02, h * 2, depth, { y: -h, z: -depth / 2 }));
    if (!opts.insert || !b.detail) return;
    bead(ink(c, opts.insert), wall, line, [[-0.011, depth - 0.002], [-0.007, depth + 0.004], [0.007, depth + 0.004], [0.011, depth - 0.002]], { closed: false });
  });
}

/** Local frame on the roof at (x, z), +Y along the roof normal: signs, siren bars, boxes. */
export function onRoof(b: ModelBuilderApi, p: Panels, x: number, z: number, fn: (b: ModelBuilderApi) => void, lift = 0): void {
  const { roof } = p.car, slope = Math.atan2(roof.height(x, z - 0.1) - roof.height(x, z + 0.1), 0.2);
  b.at({ x, y: roof.height(x, z) + lift, z, rx: slope }, fn);
}

