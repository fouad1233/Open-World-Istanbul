import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';

type B = ModelBuilderApi;

export interface SeatRowOptions {
  /** Places side by side. */
  count?: number;
  /** Width of one place. */
  pitch?: number;
  /** `shell` hard plastic of metros and trams, `cloth` padded, `coach` high back with headrest and table, `wood` slatted bench. */
  style?: 'shell' | 'cloth' | 'coach' | 'wood';
  paint?: Paint;
  pad?: Paint;
  /** Stands on a leg instead of hanging on the wall behind it. */
  leg?: boolean;
  arms?: boolean;
}

export const SEAT_HEIGHT = 0.44;

/** Seats side by side, looking to -Z, the back at z = +0.25. Marks `sit.N` for every place. */
export function seatRow(b: B, names: Names, o: SeatRowOptions = {}): void {
  const { count = 2, pitch = 0.45, style = 'shell', paint = '#2f5f9e', pad = 'fabric#24508c', leg = true } = o;
  for (let i = 0; i < count; i++) names.mark(b, 'sit', [(i - (count - 1) / 2) * pitch, SEAT_HEIGHT, 0]);
  if (!b.detail) return;
  const w = pitch * count;
  if (style === 'wood') {
    dip(b, paint);
    for (let k = 0; k < 4; k++) b.box(w, 0.025, 0.085, { y: SEAT_HEIGHT - 0.03, z: -0.17 + k * 0.105 });
    for (let k = 0; k < 4; k++) b.at({ y: SEAT_HEIGHT + 0.1 + k * 0.105, z: 0.22 + k * 0.016, rx: 0.12 }, (s) => s.box(w, 0.085, 0.022));
    b.mat('iron-black').mirrorX((s) => s.box(0.04, SEAT_HEIGHT - 0.03, 0.05, { x: w / 2 - 0.06, z: -0.15 }).at({ x: w / 2 - 0.06, z: 0.2, rx: 0.09 }, (l) => l.box(0.04, 0.92, 0.05)).box(0.04, 0.04, 0.36, { x: w / 2 - 0.06, y: SEAT_HEIGHT - 0.07 }));
    return;
  }
  for (let i = 0; i < count; i++) b.at((i - (count - 1) / 2) * pitch, 0, 0, (s) => {
    const k = pitch - 0.025, tall = style === 'coach' ? 0.78 : style === 'cloth' ? 0.56 : 0.46;
    if (style === 'shell') {
      // One bent plastic sheet: front lip, seat, back.
      dip(s, paint).sweep([[-k / 2, 0], [0, -0.022], [k / 2, 0], [k / 2, 0.02], [-k / 2, 0.02]].map(([x, y]) => [x!, y!]), [[0, SEAT_HEIGHT - 0.03, -0.23], [0, SEAT_HEIGHT - 0.03, 0.13], [0, SEAT_HEIGHT + 0.06, 0.2], [0, SEAT_HEIGHT + tall, 0.27]], { capEnds: true });
      if (o.pad) {
        dip(s, pad).box(k - 0.07, 0.022, 0.3, { y: SEAT_HEIGHT - 0.015, z: -0.04, skip: 'b' });
        s.at({ y: SEAT_HEIGHT + 0.12, z: 0.2, rx: 0.17 }, (p) => p.box(k - 0.07, tall - 0.18, 0.022, { skip: 'k' }));
      }
      return;
    }
    dip(s, pad).box(k, 0.11, 0.46, { y: SEAT_HEIGHT - 0.1, z: -0.02, bevel: 0.028 });
    s.at({ y: SEAT_HEIGHT - 0.02, z: 0.21, rx: 0.13 }, (p) => {
      p.box(k, tall, 0.09, { bevel: 0.028 });
      if (style === 'coach') p.mat('fabric', '#e9e6df').box(k * 0.72, 0.2, 0.02, { y: tall - 0.22, z: -0.05 });
      dip(p, paint).box(k * 0.94, tall - 0.04, 0.02, { y: 0.02, z: 0.05 });
    });
    if (o.arms) s.mat('plastic', '#33363a').mirrorX((a) => a.box(0.04, 0.03, 0.34, { x: k / 2, y: SEAT_HEIGHT + 0.19 }).box(0.03, 0.2, 0.03, { x: k / 2, y: SEAT_HEIGHT, z: 0.1 }));
  });
  b.mat('metal-painted', '#787e84').box(w * 0.94, 0.05, 0.28, { y: SEAT_HEIGHT - 0.11 });
  if (leg) b.box(0.07, SEAT_HEIGHT - 0.1, 0.2, { x: count > 1 ? 0 : 0.05 }).box(0.24, 0.015, 0.3);
}

/** Vertical pole from floor to ceiling; `split` opens into three branches at hand height like in new trains. */
export function grabPole(b: B, at: Vec3, h: number, o: { paint?: Paint; split?: boolean } = {}): void {
  if (!b.detail) return;
  const { paint = 'steel' } = o;
  b.at(at[0], at[1], at[2], (p) => {
    dip(p, paint);
    if (!o.split) p.cylinder(0.017, h, { segments: 7, caps: false });
    else {
      p.cylinder(0.018, 0.75, { segments: 6, caps: false }).cylinder(0.018, h - 1.75, { y: 1.75, segments: 6, caps: false });
      for (let i = 0; i < 3; i++) p.at({ ry: (i / 3) * Math.PI * 2 }, (s) => s.tube([[0, 0.74, 0], [0, 0.95, 0.09], [0, 1.55, 0.09], [0, 1.76, 0]], 0.014, { segments: 5 }));
    }
    p.mat('metal-painted', '#6f757a').cylinder(0.034, 0.02, { segments: 7 }).cylinder(0.034, 0.02, { y: h - 0.02, segments: 7, caps: false });
  });
}

/** Horizontal rail to hold on to, along a path. */
export function handrail(b: B, path: readonly Vec3[], paint: Paint = 'steel', r = 0.016): void {
  if (b.detail) dip(b, paint).tube(path, r, { segments: 5, elbow: 0.06 });
}

/** Hand straps with a triangular grip along z on a rail at `[x, y]`, from `z0` to `z1`. */
export function handStraps(b: B, at: readonly [x: number, y: number], z0: number, z1: number, o: { step?: number; paint?: Paint } = {}): void {
  if (!b.detail) return;
  const { step = 0.38, paint = '#f0c020' } = o, n = Math.max(1, Math.floor((z1 - z0) / step));
  for (let i = 0; i < n; i++) b.at(at[0], at[1], z0 + (i + 0.5) * ((z1 - z0) / n), (s) => {
    s.mat('fabric', '#2c2e31').box(0.012, 0.17, 0.03, { y: -0.17 });
    dip(s, paint).tube([[0, -0.165, 0], [0, -0.29, -0.066], [0, -0.29, 0.066]], 0.009, { segments: 4, closed: true });
  });
}

/** Strip map of a line over a door: looks to -Z, `w` metres wide, foot at y = 0. */
export function lineMap(b: B, w: number, stops: readonly string[], o: { color?: string; h?: number; title?: string } = {}): void {
  if (!b.detail) return;
  const { color = '#1f8f4e', h = 0.24, title } = o, n = stops.length, x = (i: number): number => w * 0.45 - (i * w * 0.86) / Math.max(1, n - 1) - w * 0.02;
  b.mat('white').box(w, h, 0.012, { skip: 'k' });
  b.at({ z: -0.008 }, (m) => {
    m.mat('plastic', color).box(w * 0.86, 0.018, 0.003, { y: h * 0.26, x: 0 });
    stops.forEach((s, i) => {
      m.mat('plastic', '#ffffff').box(0.022, 0.022, 0.005, { x: x(i), y: h * 0.26 - 0.002, skip: 'tblrk' });
      m.at({ x: x(i) - 0.004, y: h * 0.26 + 0.03, rz: -0.62 }, (t) => t.sign(s, Math.min(0.24, 0.022 * s.length), 0.03, { x: -Math.min(0.24, 0.022 * s.length) / 2, z: -0.003, background: '#f4f4f2', color: '#1c1f24', glow: 0 }));
    });
    if (title) m.sign(title, 0.075, 0.07, { x: w * 0.455, y: h * 0.62, z: -0.003, background: color, color: '#ffffff', glow: 0 });
  });
}

/** Amber letters on black, looking to -Z: destination over the windscreen, next stop under the ceiling. */
export function destinationDisplay(b: B, text: string, w: number, h: number, o: { color?: string; housing?: boolean } = {}): void {
  if (o.housing !== false && b.detail) b.mat('plastic', '#17181a').box(w + 0.06, h + 0.05, 0.07, { y: -0.025, z: 0.04, bevel: 0.01 });
  b.sign(text, w, h, { z: -0.002, background: '#0b0c0d', color: o.color ?? '#ffb02a', glow: 1 });
}

export interface CeilingOptions {
  /** Underside. */
  y: number;
  w: number;
  from: number;
  to: number;
  paint?: Paint;
  /** `strips` two light lines, `middle` one wide line, `spots` round lamps of old cars. */
  light?: 'strips' | 'middle' | 'spots';
  color?: string;
}

/** Ceiling with its lamps and air grilles. The lamps burn day and night, as underground. */
export function litCeiling(b: B, o: CeilingOptions): void {
  const { y, w, from, to, paint = '#eceeee', light = 'strips', color = '#f6f9ff' } = o, l = to - from, mid = (from + to) / 2;
  if (!b.detail) return;
  b.at(0, y, mid, (c) => {
    dip(c, paint).box(w, 0.03, l, { skip: 'tlrfk' });
    if (light === 'spots') {
      const n = Math.max(2, Math.round(l / 1.4));
      for (let i = 0; i < n; i++) c.at({ z: ((i + 0.5) / n - 0.5) * l }, (s) => s.mat('brass').cylinder(0.1, 0.03, { y: -0.03, segments: 14 }).mat('lamp', '#ffe2b0').sphere(0.075, { y: -0.05, segments: 12 }));
      return;
    }
    // Curved coves between wall and ceiling.
    dip(c, paint).mirrorX((s) => s.quad([w / 2, 0, l / 2], [w / 2 - 0.3, 0, l / 2], [w / 2 - 0.3, 0, -l / 2], [w / 2, 0, -l / 2]));
    const strip = (x: number, k: number): void => {
      // The core glows by day too (tunnels); the tubes beside it reach full brightness after dark.
      c.mat('led-white', color).box(k * 0.3, 0.02, l - 0.2, { x, y: -0.02, skip: 'tlrfk' });
      c.mat('lamp', color);
      for (const s of [-1, 1]) c.box(k * 0.35, 0.02, l - 0.2, { x: x + s * k * 0.325, y: -0.02, skip: 'tlrfk' });
      c.mat('metal-painted', '#c3c8cb');
      for (const s of [-1, 1]) c.box(0.012, 0.026, l - 0.2, { x: x + (s * k) / 2, y: -0.024, skip: 't' });
    };
    if (light === 'middle') strip(0, 0.34);
    else for (const s of [-1, 1]) strip(s * w * 0.27, 0.13);
    c.mat('metal-painted', '#9ba1a5');
    for (const x of light === 'middle' ? [-w * 0.27, w * 0.27] : [0]) for (let i = 0; i < Math.floor(l / 1.5); i++) for (const k of [-0.045, 0, 0.045]) c.box(0.02, 0.006, 0.85, { x: x + k, y: -0.006, z: -l / 2 + 0.8 + i * 1.5, skip: 't' });
  });
}

/** Lamps for the light service along a car: one every `step` metres. */
export function saloonLights(b: B, y: number, from: number, to: number, o: { step?: number; color?: string; intensity?: number } = {}): void {
  const { step = 5, color = '#f3f6ff', intensity = 14 } = o, n = Math.max(1, Math.round((to - from) / step));
  for (let i = 0; i < n; i++) b.light([0, y, from + ((i + 0.5) / n) * (to - from)], { color, intensity, range: 7, when: 'always' });
}

/** Card reader on a pole, foot at y = 0. */
export function cardReader(b: B): void {
  if (!b.detail) return;
  b.mat('steel').cylinder(0.02, 1.35, { segments: 8 });
  b.mat('plastic', '#e4a01b').box(0.19, 0.3, 0.09, { y: 1.02, z: -0.05, round: 0.02 }).mat('led-green', '#7dff9a').box(0.11, 0.06, 0.005, { y: 1.22, z: -0.098 }).mat('plastic', '#2a2d31').box(0.13, 0.11, 0.006, { y: 1.06, z: -0.098 });
}

/** Red fire extinguisher in its holder on a wall that looks to -Z. */
export function extinguisher(b: B): void {
  if (!b.detail) return;
  b.mat('plastic', '#b3161d').cylinder(0.065, 0.36, { z: -0.08, segments: 12 }).mat('black').cylinder(0.02, 0.07, { y: 0.36, z: -0.08, segments: 8 }).box(0.03, 0.02, 0.12, { y: 0.42, z: -0.1 });
}

/** Window sign, small and square: priority seats, no smoking. Looks to -Z. */
export function sticker(b: B, text: string, w = 0.14, h = 0.07, background = '#1f5fa8'): void {
  if (b.detail) b.sign(text, w, h, { background, color: '#ffffff', glow: 0 });
}
