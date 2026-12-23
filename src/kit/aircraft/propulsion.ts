/** Propellers, piston engines, turboprops, turbofans and jet nozzles. Everything pulls towards -z; the origin is the middle of the propeller or intake. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { hidden, strut } from './frame.ts';
import { Wing } from './lifting.ts';

type Draw = (b: ModelBuilderApi) => void;

/** Body turned about the flight axis; profile `[radius, z]` from front to back, outside faces out. `open` leaves the ends without a lid. */
export function turned(b: ModelBuilderApi, profile: readonly Vec2[], opts: { segments?: number; flat?: boolean; open?: boolean } = {}): void {
  // A lathe stands upright: laid on its nose its bottom end looks forwards.
  b.at({ rx: Math.PI / 2 }, (c) => c.lathe(profile, { segments: opts.segments ?? 24, caps: !opts.open, ...(opts.flat ? { flat: true } : {}) }));
}

/** Thin ring or disc that looks forwards at `z`. */
function washer(b: ModelBuilderApi, r0: number, r1: number, z: number, way: 1 | -1 = -1, segments = 24): void {
  const n = b.lod === 0 ? segments : b.lod === 1 ? 12 : 8;
  const p = (r: number, i: number): Vec3 => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, z];
  for (let i = 0; i < n; i++) {
    const c = r0 > 0 ? [p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)] : [p(r1, i), p(r1, i + 1), p(0, 0)];
    if (r0 <= 0) c.unshift(c.pop()!);
    b.polygon(way > 0 ? c : [...c].reverse());
  }
}

export interface BladeShape {
  /** Radius of the tip. */
  r: number;
  /** Radius where the blade starts. */
  root?: number;
  /** Widest chord. */
  chord?: number;
  /** Pitch at the root and at the tip, radians from the plane of rotation. */
  pitch?: Vec2;
  /** `round` old wooden and metal blades, `square` cut tips, `scimitar` swept back. */
  tip?: 'round' | 'square' | 'scimitar';
  paint?: Paint;
  /** Warning colour of the last centimetres. */
  tipPaint?: Paint | null;
}

/** One propeller blade along +y, turning about z. */
export function blade(b: ModelBuilderApi, o: BladeShape): void {
  const { r, root = r * 0.12, chord = r * 0.16, pitch = [0.75, 0.24], tip = 'round' } = o;
  const shares: Array<[t: number, width: number, thick: number]> = tip === 'square' ? [[0, 0.45, 0.45], [0.2, 0.85, 0.2], [0.5, 1, 0.11], [1, 0.92, 0.07]] : [[0, 0.42, 0.5], [0.16, 0.7, 0.24], [0.42, 1, 0.12], [0.75, 0.86, 0.09], [0.93, 0.58, 0.07], [1, 0.2, 0.08]];
  const list = b.lod === 0 ? shares : shares.filter((_, i) => i % 2 === 0 || i === shares.length - 1);
  // Drawn as a wing along +y whose chord lies in the plane of rotation, then pitched rib by rib.
  const w = list.map(([t, k, thick]) => {
    const y = root + (r - root) * t, c = chord * k, a = pitch[0] + (pitch[1] - pitch[0]) * Math.sqrt(t), sweep = tip === 'scimitar' ? chord * 1.1 * Math.max(0, t - 0.45) ** 2 * 3 : 0;
    return { y, c, a, thick, sweep };
  });
  const n = b.lod === 0 ? 4 : 2, xs = Array.from({ length: n + 1 }, (_, i) => 1 - Math.cos((i / n) * Math.PI * 0.5));
  const pos: number[] = [], idx: number[] = [], ring = n * 2;
  for (const s of w) {
    for (let i = 0; i < ring; i++) {
      const x = i <= n ? xs[i]! : xs[ring - i]!, h = (i <= n ? 1 : -0.35) * s.thick * s.c * 1.4 * Math.sqrt(Math.max(0, x)) * (1 - x) * 1.3, d = (0.35 - x) * s.c - s.sweep;
      // Turns clockwise seen from the seat: the leading edge moves to +x at the top.
      pos.push(d * Math.cos(s.a) - h * Math.sin(s.a) * 0, s.y, -d * Math.sin(s.a) - h);
    }
  }
  for (let k = 0; k < w.length - 1; k++) for (let i = 0; i < ring; i++) {
    const j = (i + 1) % ring, a = k * ring;
    idx.push(a + i, a + ring + j, a + j, a + i, a + ring + i, a + ring + j);
  }
  const last = (w.length - 1) * ring;
  for (let i = 1; i < ring - 1; i++) idx.push(last, last + i, last + i + 1);
  dip(b, o.paint ?? 'metal-painted#26282b').mesh(pos, idx);
  if (!b.detail || o.tipPaint === null) return;
  const y0 = r * 0.93, at = w[w.length - 1]!, c = chord * (tip === 'round' ? 0.5 : 0.94), d = [Math.cos(at.a), -Math.sin(at.a)] as const;
  dip(b, o.tipPaint ?? 'metal-painted#e8e4d8');
  for (const s of [1, -1]) {
    const p = (x: number, y: number): Vec3 => [(x - at.sweep) * d[0], y, (x - at.sweep) * d[1] - s * chord * 0.045];
    const q = [p(-c * 0.55, y0), p(c * 0.35, y0), p(c * (tip === 'round' ? 0.2 : 0.35), r * 0.985), p(-c * (tip === 'round' ? 0.3 : 0.55), r * 0.985)];
    b.polygon(s > 0 ? [...q].reverse() : q);
  }
}

/** Grey veil of a turning propeller, in the plane z = 0. */
function veil(b: ModelBuilderApi, r: number, tipPaint: string | null): void {
  b.mat('glass', '#6f7478');
  washer(b, r * 0.12, r * 0.55, 0, 1, 32);
  b.mat('glass', '#aab0b4');
  washer(b, r * 0.55, r * 0.93, 0, 1, 32);
  b.mat('glass', tipPaint ?? '#aab0b4');
  washer(b, r * 0.93, r, 0, 1, 32);
}

export interface PropellerOptions extends BladeShape {
  blades?: number;
  /** Radius and length of the spinner; `null` = bare hub. */
  spinner?: readonly [radius: number, length: number] | null;
  spinnerPaint?: Paint;
}

/** Propeller as node `name` (`prop`, `prop.1` ...) with a hidden veil `<name>.blur` for full speed, see {@link hidden}. */
export function propeller(b: ModelBuilderApi, name: string, at: Vec3, o: PropellerOptions): void {
  const n = o.blades ?? 2, [sr, sl] = o.spinner ?? [o.r * 0.07, o.r * 0.1];
  b.node(name, at, (c) => {
    for (let i = 0; i < n; i++) c.at({ rz: (i / n) * Math.PI * 2 + 0.35 }, (d) => blade(d, { ...o, root: o.root ?? sr * 0.7 }));
    if (o.spinner === null) {
      dip(c, 'steel');
      turned(c, [[0, -sl * 0.6], [sr * 0.6, -sl * 0.5], [sr, -sl * 0.1], [sr, sl * 0.6], [0, sl * 0.6]], { segments: 12 });
    } else {
      dip(c, o.spinnerPaint ?? 'chrome');
      turned(c, [[0, -sl * 0.8], [sr * 0.3, -sl * 0.72], [sr * 0.6, -sl * 0.5], [sr * 0.86, -sl * 0.2], [sr, sl * 0.1], [sr, sl * 0.2], [0, sl * 0.2]], { segments: 20 });
    }
    hidden(c, `${name}.blur`, [0, 0, 0], (d) => veil(d, o.r, o.tipPaint === null ? null : '#d8d3b8'));
  });
}

/** Radial engine behind its propeller: cylinders with cooling fins, crankcase, pushrods. Front at z = 0, `r` = outer radius. */
export function radialEngine(b: ModelBuilderApi, r: number, o: { cylinders?: number; paint?: Paint } = {}): void {
  const n = o.cylinders ?? 9, near = b.detail;
  if (b.lod === 2) return void dip(b, 'black').at({}, (c) => washer(c, 0, r, 0.1));
  dip(b, o.paint ?? 'metal-painted#5b6166');
  turned(b, [[0, -r * 0.1], [r * 0.2, -r * 0.08], [r * 0.32, r * 0.05], [r * 0.4, r * 0.2], [r * 0.4, r * 0.5], [0, r * 0.5]], { segments: 18 });
  for (let i = 0; i < n; i++) b.at({ rz: (i / n) * Math.PI * 2 }, (c) => {
    dip(c, 'metal-painted#4b4e50');
    const w = Math.min(0.62, 4.6 / n) * r * 0.5;
    if (near) {
      const fins: Vec2[] = [];
      for (let k = 0; k < 7; k++) fins.push([w * 0.78, k * 0.075], [w, k * 0.075 + 0.02], [w, k * 0.075 + 0.045], [w * 0.78, k * 0.075 + 0.06]);
      c.at({ y: r * 0.38, z: r * 0.24, s: [1, r, 1] }, (d) => d.lathe([...fins, [w * 0.6, 0.6], [0, 0.6]], { segments: 10 }));
      dip(c, 'steel').cylinder(r * 0.018, r * 0.5, { x: w * 0.5, y: r * 0.36, z: r * 0.06, segments: 5 }).cylinder(r * 0.018, r * 0.5, { x: -w * 0.5, y: r * 0.36, z: r * 0.06, segments: 5 });
      dip(c, 'metal-painted#2c2e30').box(w * 1.7, r * 0.09, w * 1.3, { y: r * 0.93, z: r * 0.18, bevel: 0.01 });
    } else c.cylinder(w, r * 0.6, { y: r * 0.38, z: r * 0.24, segments: 6 });
  });
}

/** Ring cowling around a radial engine, open in front and behind. */
export function ringCowl(b: ModelBuilderApi, r: number, l: number, paint: Paint, o: { back?: number; bumps?: number } = {}): void {
  const back = o.back ?? r * 0.94;
  dip(b, paint);
  turned(b, [[r * 0.8, l * 0.12], [r * 0.79, l * 0.05], [r * 0.83, 0], [r * 0.9, l * 0.03], [r * 0.97, l * 0.15], [r, l * 0.36], [r * 0.99, l * 0.72], [back, l]], { segments: 32, open: true });
  if (!b.detail) return;
  dip(b, 'black').ao(0.5);
  turned(b, [[back - 0.01, l], [r * 0.95, l * 0.7], [r * 0.95, l * 0.3], [r * 0.8, l * 0.12]], { segments: 32, open: true });
  b.ao(1);
  if (o.bumps) for (let i = 0; i < o.bumps; i++) dip(b, paint).at({ rz: ((i + 0.5) / o.bumps) * Math.PI * 2 }, (c) => c.at({ y: r * 0.95, z: l * 0.42, s: [0.09, 0.08, l * 0.5] }, (d) => d.sphere(1, { y: -1, segments: 10 })));
}

/** Bent exhaust pipe with a dark mouth: from `from` through `path`. */
export function exhaustPipe(b: ModelBuilderApi, path: readonly Vec3[], r: number, paint: Paint = 'metal-painted#7a6a5a'): void {
  if (b.lod === 2) return;
  dip(b, paint).tube(path, r, { segments: 8, elbow: r * 2.5 });
  const [a, z] = [path[path.length - 2]!, path[path.length - 1]!], l = Math.hypot(z[0] - a[0], z[1] - a[1], z[2] - a[2]);
  if (b.detail) strut(b.mat('black'), [z[0] - (z[0] - a[0]) / l * 0.02, z[1] - (z[1] - a[1]) / l * 0.02, z[2] - (z[2] - a[2]) / l * 0.02], [z[0] + (z[0] - a[0]) / l * 0.001, z[1] + (z[1] - a[1]) / l * 0.001, z[2] + (z[2] - a[2]) / l * 0.001], r * 1.7, r * 1.7, { segments: 8 });
}

/** Fan of a jet engine as node `name`; call it `prop.N` and the game turns it. Radius `r`, looks forwards. */
export function fan(b: ModelBuilderApi, name: string, at: Vec3, r: number, blades = 22, paint: Paint = 'metal-painted#8b9096'): void {
  const draw: Draw = (c) => {
    dip(c, 'metal-painted#3a3e42');
    turned(c, [[0, -r * 0.5], [r * 0.12, -r * 0.4], [r * 0.24, -r * 0.2], [r * 0.3, 0], [r * 0.3, r * 0.1], [0, r * 0.1]], { segments: 16 });
    if (!c.detail) return;
    // White spiral on the hub: the only thing one sees turning.
    dip(c, 'white');
    for (let i = 0; i < 9; i++) {
      const [t0, t1] = [i / 9, (i + 1) / 9], q = (t: number, w: number): Vec3 => {
        const a = t * 4.2, k = r * (0.06 + 0.2 * t) + w, z = -r * (0.47 - 0.4 * t * t) - 0.004;
        return [Math.cos(a) * k, Math.sin(a) * k, z];
      };
      c.polygon([q(t0, 0), q(t0, r * 0.045), q(t1, r * 0.045), q(t1, 0)].reverse());
    }
    dip(c, paint);
    for (let i = 0; i < blades; i++) c.at({ rz: (i / blades) * Math.PI * 2 }, (d) => {
      const w = (r * 3.4) / blades, g: Vec3[] = [[-w * 0.3, r * 0.27, 0.05 * r], [w * 0.3, r * 0.27, -0.05 * r], [w * 0.62, r * 0.7, -0.02 * r], [w * 0.4, r * 0.975, 0.02 * r], [-w * 0.55, r * 0.975, 0.16 * r], [-w * 0.5, r * 0.62, 0.12 * r]];
      d.polygon([...g].reverse());
    });
  };
  if (b.lod === 2) return;
  if (b.detail) b.node(name, at, draw);
  else b.at(at[0], at[1], at[2], draw);
}

export interface TurbofanOptions {
  /** Outer radius and length of the nacelle. */
  r: number;
  length: number;
  paint?: Paint;
  /** Bare metal lip of the intake. */
  lip?: Paint;
  /** Bypass share: `true` = short outer cowl with the hot core sticking out (airliner), `false` = one long mixed nozzle (business jet). */
  core?: boolean;
  /** Node name of the fan. */
  fan?: string;
  /** Glow of the hot parts, 0..1. */
  glow?: number;
}

/** Turbofan in its nacelle, intake lip at z = 0. Fan as node, exhaust cone, hot core. */
export function turbofan(b: ModelBuilderApi, o: TurbofanOptions): void {
  const { r, length: l, core = true } = o, paint = o.paint ?? 'metal-painted#e9eaea', end = core ? r * 0.8 : r * 0.68;
  dip(b, paint);
  const shell: Vec2[] = [[r * 0.9, l * 0.035], [r * 0.965, l * 0.1], [r, l * 0.26], [r * 0.995, l * 0.45], [r * 0.93, l * 0.75], [end, l]];
  turned(b, shell, { segments: 36, open: true });
  dip(b, o.lip ?? 'chrome');
  turned(b, [[r * 0.8, l * 0.05], [r * 0.785, l * 0.022], [r * 0.81, l * 0.004], [r * 0.835, 0], [r * 0.865, l * 0.008], [r * 0.9, l * 0.035]], { segments: 36, open: true });
  if (b.lod === 2) return;
  dip(b, 'metal-painted#8e9499').ao(0.6);
  turned(b, [[r * 0.82, l * 0.3], [r * 0.81, l * 0.14], [r * 0.8, l * 0.05]], { segments: 36, open: true });
  b.ao(1);
  fan(b, o.fan ?? 'prop', [0, 0, l * 0.26], r * 0.815, b.detail && r > 1 ? 24 : 18);
  dip(b, 'black').ao(0.4);
  washer(b, 0, r * 0.82, l * 0.31);
  b.ao(1);
  const hot = 'metal-painted#6d6258';
  if (core) {
    dip(b, 'black').ao(0.4);
    washer(b, r * 0.5, end * 0.985, l * 0.96, 1);
    dip(b, 'metal-painted#a7a19a').ao(1);
    turned(b, [[r * 0.6, l * 0.93], [r * 0.56, l * 1.08], [r * 0.42, l * 1.26]], { segments: 28, open: true });
    dip(b, 'black');
    washer(b, 0, r * 0.41, l * 1.24, 1);
    dip(b, hot);
    turned(b, [[r * 0.27, l * 1.2], [r * 0.2, l * 1.3], [0, l * 1.46]], { segments: 18, open: true });
    if (o.glow) glowRing(b, r * 0.27, r * 0.41, l * 1.235, o.glow);
  } else {
    dip(b, hot).ao(0.6);
    turned(b, [[end * 0.99, l], [end * 0.92, l * 0.86]], { segments: 28, open: true });
    b.mat('black').ao(1);
    washer(b, 0, end * 0.93, l * 0.88, 1);
    dip(b, hot);
    turned(b, [[end * 0.4, l * 0.87], [end * 0.3, l * 0.95], [0, l * 1.06]], { segments: 16, open: true });
    if (o.glow) glowRing(b, end * 0.4, end * 0.8, l * 0.878, o.glow);
  }
}

function glowRing(b: ModelBuilderApi, r0: number, r1: number, z: number, strength: number): void {
  const k = Math.round(255 * Math.min(1, strength)), hex = (v: number): string => Math.round(v).toString(16).padStart(2, '0');
  b.mat('lamp', `#${hex(k)}${hex(k * 0.32)}${hex(k * 0.08)}`);
  washer(b, r0, r1, z, 1);
}

/** Jet nozzle with movable petals and a flame as hidden node `<name>.flame`. Mouth at z = `length`, looks back. */
export function jetNozzle(b: ModelBuilderApi, name: string, at: Vec3, o: { r: number; length?: number; petals?: number; glow?: number }): void {
  const { r } = o, l = o.length ?? r * 1.5, n = o.petals ?? 16;
  b.at(at[0], at[1], at[2], (c) => {
    dip(c, 'steel#7d7770');
    turned(c, [[r, 0], [r * 0.98, l * 0.3], [r * 0.9, l * 0.65], [r * 0.76, l]], { segments: c.detail ? n : 12, flat: true, open: true });
    if (c.lod === 2) return;
    dip(c, 'metal-painted#3b3632').ao(0.7);
    turned(c, [[r * 0.75, l], [r * 0.84, l * 0.6], [r * 0.7, 0]], { segments: c.detail ? n : 12, flat: true, open: true });
    c.mat('black').ao(1);
    washer(c, 0, r * 0.75, l * 0.1, 1);
    glowRing(c, r * 0.18, r * 0.6, l * 0.105, o.glow ?? 0.9);
    if (c.detail) {
      dip(c, 'metal-painted#4d4742');
      for (let i = 0; i < n; i++) c.at({ rz: ((i + 0.5) / n) * Math.PI * 2 }, (d) => strut(d, [0, r * 0.985, l * 0.05], [0, r * 0.77, l * 0.98], 0.02, 0.045 * r, { segments: 4 }));
    }
    hidden(c, `${name}.flame`, [0, 0, l * 0.2], (d) => {
      d.mat('led-amber', '#ffb060');
      turned(d, [[r * 0.6, 0], [r * 0.66, l * 0.9], [r * 0.45, l * 2.4], [r * 0.2, l * 3.8], [0, l * 4.8]], { segments: 14, open: true });
      d.mat('led-blue', '#7fa0ff');
      turned(d, [[r * 0.64, 0], [r * 0.7, l * 0.9], [r * 0.6, l * 1.5]], { segments: 14, open: true });
    });
  });
}

/** Turboprop nacelle for a wing or nose: slim cowl, chin intake, exhaust stubs, propeller node `name`. Spinner base at z = 0. */
export function turboprop(b: ModelBuilderApi, name: string, o: { r: number; length: number; prop: number; blades?: number; paint?: Paint; spinnerPaint?: Paint; tipPaint?: Paint | null }): void {
  const { r, length: l } = o, paint = o.paint ?? 'metal-painted#e9eaea';
  dip(b, paint);
  b.at({ s: [1, 1.12, 1] }, (c) => turned(c, [[r * 0.52, 0], [r * 0.74, l * 0.06], [r * 0.93, l * 0.18], [r, l * 0.38], [r * 0.93, l * 0.7], [r * 0.5, l * 0.93], [0, l]], { segments: 24, open: true }));
  if (b.lod < 2) {
    b.at({ y: -r * 0.72, z: l * 0.05, s: [1, 0.55, 1] }, (c) => {
      dip(c, paint);
      turned(c, [[r * 0.34, l * 0.02], [r * 0.36, 0], [r * 0.4, 0], [r * 0.5, l * 0.1], [r * 0.45, l * 0.5], [0, l * 0.6]], { segments: 16, open: true });
      c.mat('black');
      washer(c, 0, r * 0.35, l * 0.02);
    });
    for (const s of [1, -1]) exhaustPipe(b, [[s * r * 0.7, r * 0.15, l * 0.22], [s * r * 1.05, r * 0.12, l * 0.26], [s * r * 1.2, r * 0.1, l * 0.4]], r * 0.17, 'steel#8a7a6a');
  }
  propeller(b, name, [0, 0, -0.02], { r: o.prop, blades: o.blades ?? 4, chord: o.prop * 0.15, tip: 'square', spinner: [r * 0.52, r * 1.1], spinnerPaint: o.spinnerPaint ?? 'chrome', tipPaint: o.tipPaint ?? null });
}

/** Pylon that carries an engine: a thin symmetric wing between two chords. */
export function pylon(b: ModelBuilderApi, from: { at: Vec3; chord: number }, to: { at: Vec3; chord: number }, paint: Paint, thick = 0.1): void {
  const w = new Wing({ ribs: [{ ...from, thick }, { ...to, thick }] });
  dip(b, paint);
  const n = b.lod === 0 ? 6 : 3, ring = (u: number): Vec3[] => w.section(u, 0, 1, n), [p, q] = [ring(0), ring(w.span)];
  p.forEach((a, i) => {
    const j = (i + 1) % p.length;
    b.quad(q[i]!, q[j]!, p[j]!, a);
  });
}
