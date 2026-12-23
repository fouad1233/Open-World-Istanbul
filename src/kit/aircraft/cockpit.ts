/** What a pilot sees: instruments, displays, panels, sticks, yokes, levers, pedals and seats. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { carSeat } from '../vehicle/cabin.ts';
import { lettering } from '../vehicle/lettering.ts';
import { dip, type Paint } from '../boat/paint.ts';
import { strut } from './frame.ts';

/** Marks on the dials: white by day, softly lit at night. */
const INK: Paint = 'lamp#c9c8bd';
const TAU = Math.PI * 2;

export type GaugeKind = 'airspeed' | 'attitude' | 'altimeter' | 'turn' | 'heading' | 'climb' | 'rpm' | 'small' | 'vor';

/** Flat part of a ring in the plane z that looks to -z. Angles run clockwise for the reader from twelve o'clock. */
function arc(b: ModelBuilderApi, r0: number, r1: number, from: number, to: number, z: number, steps: number): void {
  const p = (r: number, a: number): Vec3 => [-Math.sin(a) * r, Math.cos(a) * r, z];
  for (let i = 0; i < steps; i++) {
    const [a, c] = [from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps];
    if (r0 > 0) b.quad(p(r0, c), p(r1, c), p(r1, a), p(r0, a));
    else b.tri(p(0, 0), p(r1, c), p(r1, a));
  }
}

/** Needle from the middle to `r` at an angle. */
function needle(b: ModelBuilderApi, r: number, a: number, w: number, z: number): void {
  const [s, c] = [-Math.sin(a), Math.cos(a)], p = (x: number, y: number): Vec3 => [s * y - c * x, c * y + s * x, z];
  b.polygon([p(w, -r * 0.25), p(w, r * 0.7), p(0, r), p(-w, r * 0.7), p(-w, -r * 0.25)]);
}

/** Round instrument, 80 mm across for `r` = 0.04, back on z = 0, read from -z. `value` 0..1 sets the needle. */
export function gauge(b: ModelBuilderApi, kind: GaugeKind, r = 0.04, value = 0.4): void {
  if (!b.detail) return;
  const z = -0.006, n = 14, sweep = (t: number): number => -2.4 + 4.8 * t;
  dip(b, 'black').at({ rx: -Math.PI / 2 }, (c) => c.lathe([[r * 1.16, 0], [r * 1.14, 0.012], [r, 0.013], [r * 0.96, 0.005]], { segments: n }));
  if (kind === 'attitude') {
    b.mat('led-white', '#2f6fb0');
    arc(b, 0, r * 0.97, -Math.PI / 2 - 0.06, Math.PI / 2 - 0.06, z, 7);
    b.mat('led-white', '#5e3a1c');
    arc(b, 0, r * 0.97, Math.PI / 2 - 0.06, (Math.PI * 3) / 2 - 0.06, z, 7);
    dip(b, INK).at({ rz: 0.06 }, (c) => {
      for (const [w, y] of [[1.7, 0], [0.5, 0.25], [0.5, -0.25], [0.3, 0.42], [0.3, -0.42]] as const) c.box(w * r, r * 0.035, 0.001, { y: y * r, z: z - 0.001, skip: 'ktblr' });
    });
    b.mat('led-amber', '#e08a20').box(r * 0.5, r * 0.07, 0.001, { x: r * 0.42, y: -r * 0.03, z: z - 0.003, skip: 'ktblr' }).box(r * 0.5, r * 0.07, 0.001, { x: -r * 0.42, y: -r * 0.03, z: z - 0.003, skip: 'ktblr' });
    b.box(r * 0.09, r * 0.09, 0.001, { y: -r * 0.045, z: z - 0.003, skip: 'ktblr' });
    return;
  }
  b.mat('plastic', '#0c0d0e');
  arc(b, 0, r * 0.97, 0, TAU, z, n);
  dip(b, INK);
  const full = kind === 'heading' || kind === 'altimeter' || kind === 'vor', marks = kind === 'small' ? 5 : kind === 'climb' ? 9 : 12;
  for (let i = 0; i < marks; i++) {
    const a = full ? (i / marks) * TAU : kind === 'climb' ? -Math.PI / 2 - 2.6 + (5.2 * i) / 8 : sweep(i / (marks - 1));
    arc(b, r * (i % 3 === 0 ? 0.72 : 0.8), r * 0.93, a - 0.045, a + 0.045, z - 0.0008, 1);
  }
  if (kind === 'airspeed' || kind === 'rpm' || kind === 'small') {
    b.mat('led-green', '#1f8f45');
    arc(b, r * 0.86, r * 0.95, sweep(0.28), sweep(0.7), z - 0.0012, 5);
    b.mat('led-amber', '#c79a1e');
    arc(b, r * 0.86, r * 0.95, sweep(0.7), sweep(0.9), z - 0.0012, 3);
    b.mat('led-red', '#c02a1e');
    arc(b, r * 0.72, r * 0.95, sweep(0.9), sweep(0.92), z - 0.0012, 1);
    dip(b, INK);
    needle(b, r * 0.8, sweep(value), r * 0.045, z - 0.002);
  } else if (kind === 'altimeter') {
    needle(b, r * 0.8, value * TAU, r * 0.04, z - 0.002);
    needle(b, r * 0.52, value * 3.1, r * 0.065, z - 0.0025);
    b.mat('lamp', '#8f8f86').box(r * 0.34, r * 0.17, 0.001, { x: -r * 0.42, y: -r * 0.08, z: z - 0.0012, skip: 'ktblr' });
  } else if (kind === 'climb') needle(b, r * 0.8, -Math.PI / 2 + (value - 0.5) * 2, r * 0.045, z - 0.002);
  else if (kind === 'turn') {
    b.at({ y: r * 0.04, z: z - 0.002, rz: (value - 0.5) * 0.9 }, (c) => c.box(r * 1.3, r * 0.07, 0.001, { skip: 'ktblr' }).box(r * 0.07, r * 0.26, 0.001, { skip: 'ktblr' }).box(r * 0.17, r * 0.17, 0.001, { y: -r * 0.05, skip: 'ktblr' }));
    b.box(r * 0.9, r * 0.17, 0.001, { y: -r * 0.55, z: z - 0.001, skip: 'ktblr' }).mat('black').box(r * 0.15, r * 0.15, 0.001, { y: -r * 0.54, z: z - 0.002, skip: 'ktblr' });
  } else {
    // Compass card with the little aeroplane, or the crossed needles of a radio beacon.
    b.mat('led-amber', '#e0861e');
    b.box(r * 0.07, r * 0.9, 0.001, { y: -r * 0.4, z: z - 0.002, skip: 'ktblr' }).box(r * 0.62, r * 0.09, 0.001, { y: r * 0.02, z: z - 0.002, skip: 'ktblr' }).box(r * 0.3, r * 0.07, 0.001, { y: -r * 0.36, z: z - 0.002, skip: 'ktblr' });
  }
}

/** Large display with horizon, speed and height tapes and compass, middle of the foot line at the origin, read from -z. */
export function flightDisplay(b: ModelBuilderApi, w = 0.24, h = 0.18): void {
  screen(b, w, h, (c, sw, sh) => {
    const flat = (x: number, y: number, bw: number, bh: number, z = 0): void => void c.box(bw, bh, 0.0006, { x: -x, y: y - bh / 2, z: -z, skip: 'ktblr' });
    c.mat('led-white', '#2d6fc0');
    flat(0, sh * 0.72, sw, sh * 0.56);
    c.mat('led-white', '#6a4218');
    flat(0, sh * 0.22, sw, sh * 0.44);
    c.mat('led-white', '#e6e8e6');
    flat(0, sh * 0.44, sw, sh * 0.012, 0.001);
    for (const [y, l] of [[0.12, 0.1], [0.24, 0.17], [-0.12, 0.1], [-0.24, 0.17]] as const) flat(0, sh * (0.44 + y), sw * l, sh * 0.01, 0.001);
    c.mat('led-white', '#15191d');
    flat(-sw * 0.38, sh * 0.52, sw * 0.12, sh * 0.74, 0.0012);
    flat(sw * 0.38, sh * 0.52, sw * 0.12, sh * 0.74, 0.0012);
    c.mat('led-white', '#e6e8e6');
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) flat(s * sw * 0.345, sh * (0.22 + i * 0.1), sw * 0.03, sh * 0.009, 0.0016);
    c.mat('led-white', '#090b0d');
    flat(-sw * 0.38, sh * 0.52, sw * 0.13, sh * 0.09, 0.0018);
    flat(sw * 0.38, sh * 0.52, sw * 0.13, sh * 0.09, 0.0018);
    c.mat('led-white', '#f2f4f2');
    for (const [s, t] of [[-1, '108'], [1, '1450']] as const) c.at({ x: -s * sw * 0.38, y: sh * 0.495, z: -0.0024 }, (d) => lettering(d, t, sh * 0.055, { width: 0.5, spacing: 0.18 }));
    c.mat('led-amber', '#ffc21c');
    for (const s of [-1, 1]) flat(s * sw * 0.11, sh * 0.44, sw * 0.12, sh * 0.02, 0.002);
    c.mat('led-white', '#101417');
    c.at({ y: sh * 0.06, z: -0.0016 }, (d) => arc(d, 0, sh * 0.2, -Math.PI / 2, Math.PI / 2, 0, 8));
    c.mat('led-white', '#dfe2df');
    c.at({ y: sh * 0.06, z: -0.002 }, (d) => {
      for (let i = 0; i < 9; i++) arc(d, sh * 0.17, sh * 0.195, -1.5 + i * 0.375 - 0.02, -1.5 + i * 0.375 + 0.02, 0, 1);
    });
  });
}

/** Large display with a moving map of the Bosphorus and engine bars, read from -z. */
export function mapDisplay(b: ModelBuilderApi, w = 0.24, h = 0.18): void {
  screen(b, w, h, (c, sw, sh) => {
    const p = (x: number, y: number): Vec3 => [-(x - 0.5) * sw, y * sh, -0.0008];
    c.mat('led-white', '#22502c');
    c.quad([sw / 2, 0, 0], [-sw / 2, 0, 0], [-sw / 2, sh, 0], [sw / 2, sh, 0]);
    // Strait from the Black Sea down to the Marmara.
    c.mat('led-white', '#173f73');
    const west: Vec2[] = [[0.66, 1], [0.6, 0.82], [0.63, 0.66], [0.55, 0.5], [0.5, 0.36], [0.42, 0.24], [0.2, 0.16]], east: Vec2[] = [[0.76, 1], [0.7, 0.82], [0.72, 0.66], [0.64, 0.5], [0.6, 0.36], [0.62, 0.24], [0.8, 0.1]];
    west.forEach((q, i) => {
      if (!i) return;
      c.quad(p(...west[i - 1]!), p(...q), p(...east[i]!), p(...east[i - 1]!));
    });
    c.polygon([p(0.2, 0.16), p(0.2, 0), p(1, 0), p(0.8, 0.1)]);
    c.mat('led-white', '#0c1013').box(sw * 0.19, sh, 0.0004, { x: sw * 0.405, z: -0.0014, skip: 'ktblr' });
    for (let i = 0; i < 5; i++) {
      c.mat('led-green', i === 3 ? '#c9a21e' : '#26b858').box(sw * (0.06 + ((i * 7) % 5) * 0.018), sh * 0.03, 0.0004, { x: sw * 0.42, y: sh * (0.12 + i * 0.17), z: -0.002, skip: 'ktblr' });
      c.mat('led-white', '#8a9196').box(sw * 0.15, sh * 0.008, 0.0004, { x: sw * 0.405, y: sh * (0.09 + i * 0.17), z: -0.002, skip: 'ktblr' });
    }
    c.mat('led-white', '#d64fd0');
    const route: Vec2[] = [[0.42, 0.06], [0.5, 0.42], [0.68, 0.86]];
    route.slice(1).forEach((q, i) => {
      const a = route[i]!;
      c.quad(p(a[0], a[1]), p(q[0], q[1]), p(q[0] + 0.012, q[1]), p(a[0] + 0.012, a[1]));
    });
    c.mat('led-white', '#ffffff').at({ x: 0, y: sh * 0.42, z: -0.002 }, (d) => d.polygon([[0, sh * 0.06, 0], [sh * 0.035, -sh * 0.03, 0], [-sh * 0.035, -sh * 0.03, 0]]));
  });
}

function screen(b: ModelBuilderApi, w: number, h: number, fn: (b: ModelBuilderApi, w: number, h: number) => void): void {
  if (!b.detail) return;
  dip(b, 'plastic#1a1c1e').box(w, h, 0.022, { z: -0.004, bevel: 0.004 });
  b.at({ y: h * 0.07, z: -0.0155 }, (c) => fn(c, w * 0.86, h * 0.86));
  dip(b, 'plastic#3a3d40');
  for (let i = 0; i < 6; i++) b.box(0.012, 0.006, 0.004, { x: ((i - 2.5) * w) / 7.5, y: h * 0.018, z: -0.017, skip: 'k' });
}

/** Radio stack: units one above the other with lit digits and knobs. Foot at y = 0, read from -z. */
export function radioStack(b: ModelBuilderApi, w = 0.16, units = 5): void {
  if (!b.detail) return;
  const h = 0.042, digits = ['118.10', '121.80', '113.60', '7000', '129.25', '0415'];
  for (let i = 0; i < units; i++) b.at({ y: i * (h + 0.002) }, (c) => {
    dip(c, 'plastic#17191b').box(w, h, 0.016, { skip: 'k', bevel: 0.002 });
    c.mat('led-white', '#0a0e10').box(w * 0.6, h * 0.5, 0.001, { y: h * 0.25, z: -0.0085, skip: 'ktblr' });
    c.mat('led-amber', '#ff8a24').at({ y: h * 0.36, z: -0.0095 }, (d) => lettering(d, digits[i % digits.length]!, h * 0.3, { width: 0.5, spacing: 0.2 }));
    dip(c, 'plastic#494d50');
    for (const x of [-0.4, 0.4]) c.at({ x: x * w, y: h * 0.5, z: -0.008, rx: -Math.PI / 2 }, (d) => d.cylinder(0.009, 0.014, { segments: 8 }));
  });
}

/** Row of rocker switches, `n` of them, 18 mm apart, read from -z. */
export function switches(b: ModelBuilderApi, n: number, colours: readonly Paint[] = ['plastic#d9d9d2']): void {
  if (!b.detail) return;
  for (let i = 0; i < n; i++) dip(b, colours[i % colours.length]!).at({ x: ((n - 1) / 2 - i) * 0.018, rx: i % 3 ? 0.25 : -0.25 }, (c) => c.box(0.012, 0.022, 0.012, { skip: 'k' }));
}

export interface PanelOptions {
  /** Width at the top, height, half width at the foot. */
  w: number;
  h: number;
  foot?: number;
  /** `dials` classic six instruments, `glass` two large displays, `mixed` both. */
  style?: 'dials' | 'glass' | 'mixed';
  paint?: Paint;
  /** Depth of the hood over the instruments; 0 = none. */
  hood?: number;
  /** Where the pilot sits, metres left of the middle. */
  pilot?: number;
}

/** Complete instrument panel that looks to the pilot (+z), foot at y = 0, face at z = 0. */
export function instrumentPanel(b: ModelBuilderApi, o: PanelOptions): void {
  if (!b.detail) return;
  const { w, h, foot = w * 0.92, style = 'dials', hood = 0.16 } = o, px = o.pilot ?? w * 0.24, paint = o.paint ?? 'plastic#5b5f61';
  // From here on the reader looks along +z of this frame, his right is -x.
  b.at({ ry: Math.PI }, (c) => {
    dip(c, paint);
    const top = w / 2, low = foot / 2, face: Vec3[] = [[low, 0, 0], [-low, 0, 0], [-top, h * 0.45, 0], [-top * 0.94, h * 0.86, 0], [-top * 0.7, h, 0], [top * 0.7, h, 0], [top * 0.94, h * 0.86, 0], [top, h * 0.45, 0]];
    c.polygon(face).polygon(face.map(([x, y]): Vec3 => [x, y, 0.03]).reverse());
    const at = (x: number, y: number, fn: (b: ModelBuilderApi) => void): void => void c.at({ x: -x, y, z: -0.002 }, fn);
    if (style === 'dials') {
      const r = Math.min(0.041, h * 0.105), step = r * 2.5, y1 = h * 0.74, y2 = y1 - step;
      const six: Array<[GaugeKind, number]> = [['airspeed', 0.44], ['attitude', 0], ['altimeter', 0.16], ['turn', 0.5], ['heading', 0], ['climb', 0.54]];
      six.forEach(([k, v], i) => at(-px + ((i % 3) - 1) * step, i < 3 ? y1 : y2, (d) => gauge(d, k, r, v)));
      at(-px + 2 * step, y1, (d) => gauge(d, 'vor', r * 0.95, 0));
      at(-px + 2 * step, y2, (d) => gauge(d, 'rpm', r * 0.95, 0.62));
      for (let i = 0; i < 4; i++) at(-px - 1.75 * step, y1 - (i - 0.3) * r * 1.35, (d) => gauge(d, 'small', r * 0.5, 0.35 + ((i * 7) % 4) * 0.1));
      at(-px + 3.2 * step + 0.05, h * 0.36, (d) => radioStack(d, 0.158, Math.min(5, Math.max(3, Math.floor((h * 0.6) / 0.044)))));
      if (w > 0.9) at(-px + 3.2 * step + 0.24, y1 - 0.02, (d) => gauge(d, 'rpm', r * 0.95, 0.5));
    } else {
      const dw = Math.min(0.26, w * 0.26), dh = Math.min(dw * 0.78, h * 0.62);
      at(-px, h * 0.3, (d) => flightDisplay(d, dw, dh));
      at(-px + dw * 1.08, h * 0.3, (d) => mapDisplay(d, dw, dh));
      if (w > 0.95) at(-px + dw * 2.16, h * 0.3, (d) => flightDisplay(d, dw, dh));
      if (style === 'mixed') for (let i = 0; i < 3; i++) at(-px - dw * 0.5 - 0.05, h * (0.76 - i * 0.2), (d) => gauge(d, (['airspeed', 'attitude', 'altimeter'] as const)[i]!, 0.03, 0.4));
    }
    at(-px, h * 0.12, (d) => switches(d, 9, ['plastic#d9d9d2', 'plastic#d9d9d2', 'plastic#b3261e']));
    if (hood) {
      dip(c, 'plastic#1f2123');
      const rim: Vec2[] = [[top + 0.012, h * 0.74], [top * 0.95 + 0.012, h * 0.88], [top * 0.7, h + 0.014], [-top * 0.7, h + 0.014], [-top * 0.95 - 0.012, h * 0.88], [-top - 0.012, h * 0.74]];
      rim.slice(1).forEach((q, i) => {
        const a = rim[i]!, deep = 0.1;
        c.quad([a[0], a[1], deep], [a[0], a[1], -hood * 0.5], [q[0], q[1], -hood * 0.5], [q[0], q[1], deep]).quad([q[0], q[1], deep], [q[0], q[1], -hood * 0.5], [a[0], a[1], -hood * 0.5], [a[0], a[1], deep]);
      });
    }
  });
}

/** Control wheel of a light aircraft as node `name`: horn-shaped yoke on a column that comes out of the panel. Origin = middle of the grip. */
export function yoke(b: ModelBuilderApi, name: string, at: Vec3, column = 0.24): void {
  if (!b.detail) return;
  b.node(name, at, (c) => {
    dip(c, 'steel').at({ rx: -Math.PI / 2 }, (d) => d.cylinder(0.014, column, { segments: 8 }));
    dip(c, 'plastic#1b1c1e').box(0.09, 0.05, 0.035, { y: -0.025, bevel: 0.008 });
    c.tube([[-0.14, 0.085, 0.012], [-0.155, 0.02, 0.012], [-0.12, -0.045, 0.01], [-0.04, -0.012, 0], [0.04, -0.012, 0], [0.12, -0.045, 0.01], [0.155, 0.02, 0.012], [0.14, 0.085, 0.012]], 0.014, { segments: 7, elbow: 0.04 });
    dip(c, 'led-red#a52018').box(0.012, 0.012, 0.012, { x: -0.138, y: 0.088, z: 0.018 });
  });
}

/** Control stick as node `name`, pivot at the floor. `h` = height of the grip. */
export function stick(b: ModelBuilderApi, name: string, at: Vec3, h = 0.42, bend = 0): void {
  if (!b.detail) return;
  b.node(name, at, (c) => {
    dip(c, 'rubber').cone(0.05, 0.07, { segments: 10 });
    dip(c, 'metal-painted#4a4e52').tube([[0, 0, 0], [0, h * 0.35, bend], [0, h * 0.72, bend * 0.6]], 0.012, { segments: 6, elbow: 0.08 });
    dip(c, 'plastic#17181a').at({ y: h * 0.7, z: bend * 0.6, rx: 0.12 }, (d) => {
      d.cylinder(0.018, h * 0.27, { top: 0.021, segments: 8 }).box(0.034, 0.03, 0.045, { y: h * 0.25, z: -0.006, bevel: 0.006 });
      dip(d, 'led-red#a52018').box(0.01, 0.01, 0.01, { y: h * 0.25 + 0.03, z: 0.004 });
    });
  });
}

/** Collective lever of a helicopter as node `name`, left of the seat, pivot at its rear end. */
export function collectiveLever(b: ModelBuilderApi, name: string, at: Vec3, l = 0.5): void {
  if (!b.detail) return;
  b.node(name, at, (c) => {
    dip(c, 'metal-painted#4a4e52').tube([[0, 0, 0], [0, 0.1, -l * 0.55], [0, 0.16, -l * 0.78]], 0.014, { segments: 6, elbow: 0.1 });
    strut(dip(c, 'rubber'), [0, 0.15, -l * 0.74], [0, 0.21, -l], 0.042, 0.042, { segments: 8 });
    dip(c, 'plastic#17181a').box(0.05, 0.045, 0.06, { y: 0.2, z: -l - 0.01, bevel: 0.008 });
  });
}

/** Rudder pedals for one pilot, each as node `<name>.l` and `<name>.r`; middle at the floor. */
export function pedals(b: ModelBuilderApi, name: string, at: Vec3, gap = 0.17): void {
  if (!b.detail) return;
  for (const [s, k] of [[-1, 'l'], [1, 'r']] as const) b.node(`${name}.${k}`, [at[0] + (s * gap) / 2, at[1], at[2]], (c) => {
    dip(c, 'metal-painted#8d9194').tube([[0, 0, 0], [0, 0.13, -0.02]], 0.008, { segments: 5 });
    dip(c, 'metal-plate').at({ y: 0.12, z: -0.02, rx: -0.35 }, (d) => d.box(0.085, 0.085, 0.012, { bevel: 0.003 }));
  });
}

/** Throttle, propeller and mixture knobs that come out of a panel towards the pilot; origin on the panel face. */
export function pushRods(b: ModelBuilderApi, out: readonly number[] = [0.05, 0.02, 0.02]): void {
  if (!b.detail) return;
  const colour: Paint[] = ['plastic#17181a', 'plastic#1f4fa0', 'plastic#b3261e'];
  out.forEach((l, i) => b.at({ x: (i - (out.length - 1) / 2) * 0.055, rx: Math.PI / 2 }, (c) => {
    dip(c, 'steel').cylinder(0.005, l + 0.03, { segments: 6 });
    dip(c, colour[i % 3]!).cylinder(0.018, 0.022, { y: l + 0.03, segments: 10 });
  }));
}

/** Throttle quadrant between two seats: box with levers for `engines` engines, flaps and trim wheel. */
export function throttleBox(b: ModelBuilderApi, engines = 2, o: { w?: number; l?: number; h?: number; paint?: Paint } = {}): void {
  if (!b.detail) return;
  const { w = 0.24, l = 0.5, h = 0.3 } = o;
  dip(b, o.paint ?? 'plastic#4c5053').box(w, h, l, { bevel: 0.012, taper: [0.9, 0.95] });
  for (let i = 0; i < engines; i++) b.at({ x: (i - (engines - 1) / 2) * 0.05, y: h, z: -l * 0.18, rx: -0.4 }, (c) => {
    dip(c, 'steel').box(0.008, 0.12, 0.014);
    dip(c, 'plastic#e4e2da').box(0.034, 0.028, 0.026, { y: 0.115, bevel: 0.006 });
  });
  b.at({ x: w * 0.36, y: h, z: l * 0.05, rx: 0.3 }, (c) => dip(dip(c, 'steel').box(0.008, 0.07, 0.012), 'plastic#17181a').box(0.026, 0.02, 0.03, { y: 0.068 }));
  dip(b, 'plastic#17181a');
  b.mirrorX((c) => c.at({ x: w * 0.5, y: h * 0.72, z: l * 0.12, rz: Math.PI / 2 }, (d) => d.cylinder(0.11, 0.02, { y: -0.012, segments: 18 })));
  b.at({ y: h + 0.001, z: l * 0.32, rx: -Math.PI / 2 }, (c) => c.at({ ry: Math.PI }, (d) => switches(d, 6)));
}

/** Pilot's or passenger's seat; the origin is the seat surface, as in `SeatDef.position`. */
export function aircraftSeat(b: ModelBuilderApi, at: Vec3, o: { kind?: 'bucket' | 'sport' | 'chair'; paint?: Paint; legs?: number; ry?: number } = {}): void {
  if (!b.detail) return;
  b.at({ x: at[0], y: at[1], z: at[2], ry: o.ry ?? 0 }, (c) => {
    dip(c, o.paint ?? 'fabric#4a4f57');
    carSeat(c, o.kind ?? 'bucket', o.legs ?? 0.28);
  });
}

/** Jet seat with rails, headbox and yellow-black handle. */
export function ejectionSeat(b: ModelBuilderApi, at: Vec3): void {
  if (!b.detail) return;
  b.at(at[0], at[1], at[2], (c) => {
    dip(c, 'fabric#4b5043').box(0.44, 0.1, 0.46, { y: -0.1, z: -0.06, bevel: 0.02 });
    c.at({ rx: 0.22, z: 0.2 }, (d) => {
      dip(d, 'fabric#4b5043').box(0.42, 0.66, 0.09, { bevel: 0.02 });
      dip(d, 'metal-painted#2f3336').box(0.48, 0.95, 0.1, { y: -0.1, z: 0.1 }).box(0.36, 0.22, 0.2, { y: 0.68, z: 0.03, bevel: 0.03 });
    });
    dip(c, 'line-yellow').tube([[-0.05, 0, -0.3], [-0.05, 0.06, -0.31], [0.05, 0.06, -0.31], [0.05, 0, -0.3]], 0.011, { segments: 6, elbow: 0.02 });
  });
}
