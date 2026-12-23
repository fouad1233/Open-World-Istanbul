/** Rotors of helicopters and gyrocopters, tail rotors, skids and the mast between them. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { dip, type Paint } from '../boat/paint.ts';
import { hidden, strut } from './frame.ts';

export interface MainRotorOptions {
  /** Radius of the disc. */
  r: number;
  blades?: number;
  chord?: number;
  /** Hanging of the tips at rest, metres. */
  droop?: number;
  paint?: Paint;
  tipPaint?: Paint;
  /** Height of the mast below the head. */
  mast?: number;
  /** `starflex` three-armed plate, `teeter` one seesaw for two blades, `hinged` round head with dampers. */
  head?: 'starflex' | 'teeter' | 'hinged';
  /** -1 = blades trail the other way (rotor turns clockwise seen from above). The game turns every rotor anticlockwise. */
  way?: 1 | -1;
  /** Direction of the first blade, radians. */
  start?: number;
}

/** Main rotor as node `name` (`rotor.main`), head at `at`, with a hidden veil `<name>.blur` for full speed. */
export function mainRotor(b: ModelBuilderApi, name: string, at: Vec3, o: MainRotorOptions): void {
  const { r } = o, n = o.blades ?? 3, c = o.chord ?? r * 0.065, way = o.way ?? 1, head = o.head ?? (n === 2 ? 'teeter' : n === 3 ? 'starflex' : 'hinged');
  const root = Math.max(0.35, r * 0.1), mast = o.mast ?? 0.4;
  if (b.lod < 2) {
    dip(b, 'steel').cylinder(r * 0.013 + 0.02, mast, { x: at[0], y: at[1] - mast, z: at[2], segments: 10 });
    if (b.detail) {
      dip(b, 'metal-painted#3a3d40').cylinder(0.13, 0.035, { x: at[0], y: at[1] - mast * 0.55, z: at[2], segments: 16 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        strut(b, [at[0] + Math.cos(a) * 0.12, at[1] - mast, at[2] + Math.sin(a) * 0.12], [at[0] + Math.cos(a) * 0.12, at[1] - mast * 0.52, at[2] + Math.sin(a) * 0.12], 0.02, 0.02, { segments: 5 });
      }
    }
  }
  b.node(name, at, (m) => {
    if (m.lod < 2) drawHead(m, head, n, root, o.start ?? 0);
    for (let i = 0; i < n; i++) m.at({ ry: (o.start ?? 0) + (i / n) * Math.PI * 2 }, (d) => rotorBlade(d, root, r, c, o.droop ?? r * 0.045, way, o.paint ?? 'metal-painted#3d4247', o.tipPaint ?? 'metal-painted#e3b52a'));
    hidden(m, `${name}.blur`, [0, 0.02, 0], (d) => {
      disc(d.mat('glass', '#8d9296'), root, r * 0.92, 40);
      disc(d.mat('glass', '#cdbb74'), r * 0.92, r, 40);
    });
  });
}

/** Flat ring in the plane y = 0; glass shows from both sides. */
function disc(b: ModelBuilderApi, r0: number, r1: number, n: number): void {
  const p = (r: number, i: number): Vec3 => [Math.cos((i / n) * Math.PI * 2) * r, 0, -Math.sin((i / n) * Math.PI * 2) * r];
  for (let i = 0; i < n; i++) b.quad(p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1));
}

/** Blade along +x, leading edge to -z for `way` 1. Hangs down towards the tip. */
function rotorBlade(b: ModelBuilderApi, r0: number, r1: number, chord: number, droop: number, way: 1 | -1, paint: Paint, tipPaint: Paint): void {
  const n = b.lod === 0 ? 7 : b.lod === 1 ? 3 : 1, y = (x: number): number => -droop * ((x - r0) / (r1 - r0)) ** 2;
  const part = (from: number, to: number, count: number): void => {
    const pos: number[] = [], idx: number[] = [];
    // Section: sharp trailing edge, thick nose. Four corners are enough for a blade.
    for (let i = 0; i <= count; i++) {
      const x = from + ((to - from) * i) / count, h = y(x), a = 0.1 * (1 - (x - r0) / (r1 - r0)) * way;
      for (const [z, up] of [[-0.28, 0], [-0.12, 0.065], [0.72, 0.004], [-0.12, -0.045]] as const) pos.push(x, h + up * chord - a * z * chord * way, z * chord * way);
    }
    for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, c = i * 4 + ((k + 1) % 4);
      if (way > 0) idx.push(a, a + 4, c + 4, a, c + 4, c);
      else idx.push(a, c + 4, a + 4, a, c, c + 4);
    }
    const e = count * 4;
    if (way > 0) idx.push(e, e + 3, e + 2, e, e + 2, e + 1);
    else idx.push(e, e + 2, e + 3, e, e + 1, e + 2);
    b.mesh(pos, idx);
  };
  dip(b, paint);
  const mark = r1 - Math.min(0.35, r1 * 0.07);
  part(r0, b.detail ? mark : r1, n);
  if (b.detail) {
    dip(b, tipPaint);
    part(mark, r1, 1);
    dip(b, 'steel').box(r0 * 0.5, 0.05, chord * 0.42, { x: r0 * 0.95, y: -0.025, bevel: 0.01 });
  }
}

function drawHead(b: ModelBuilderApi, kind: NonNullable<MainRotorOptions['head']>, n: number, r: number, start: number): void {
  dip(b, 'metal-painted#4a4e52');
  if (kind === 'teeter') {
    b.at({ ry: start }, (c) => {
      c.box(r * 1.9, 0.07, 0.12, { y: -0.035, bevel: 0.015 });
      dip(c, 'steel').cylinder(0.055, 0.16, { y: -0.08, segments: 10 }).box(0.16, 0.12, 0.2, { y: -0.06, bevel: 0.02 });
      if (c.detail) for (const s of [1, -1]) strut(c, [s * 0.14, -0.2, s * 0.12], [s * 0.3, -0.01, s * 0.12], 0.018, 0.018, { segments: 5 });
    });
    return;
  }
  b.cylinder(r * 0.3, 0.09, { y: -0.045, segments: 14 }).cylinder(r * 0.16, 0.08, { y: 0.045, top: r * 0.08, segments: 12 });
  for (let i = 0; i < n; i++) b.at({ ry: start + (i / n) * Math.PI * 2 }, (c) => {
    dip(c, kind === 'starflex' ? 'metal-painted#5c6165' : 'metal-painted#4a4e52').box(r * 0.8, 0.05, 0.13, { x: r * 0.55, y: -0.025, bevel: 0.012 });
    if (!c.detail) return;
    dip(c, 'rubber').at({ x: r * 0.62, rz: Math.PI / 2 }, (d) => d.cylinder(0.062, 0.16, { y: -0.08, segments: 10 }));
    strut(dip(c, 'steel'), [r * 0.32, -0.22, 0.13], [r * 0.6, -0.01, 0.11], 0.018, 0.018, { segments: 5 });
  });
}

/** Open tail rotor as node `name` (`rotor.tail`), turning about x on the side `side` of the fin. */
export function tailRotor(b: ModelBuilderApi, name: string, at: Vec3, o: { r: number; blades?: number; chord?: number; paint?: Paint; tipPaint?: Paint; shaft?: number }): void {
  const { r } = o, n = o.blades ?? 2, c = o.chord ?? r * 0.17, near = b.detail;
  if (b.lod < 2 && o.shaft) strut(dip(b, 'steel'), [at[0] - o.shaft, at[1], at[2]], at, 0.06, 0.06, { segments: 8 });
  b.node(name, at, (m) => {
    if (m.lod < 2) dip(m, 'metal-painted#4a4e52').at({ rz: Math.PI / 2 }, (d) => d.cylinder(r * 0.09, 0.1, { y: -0.05, segments: 10 }));
    for (let i = 0; i < n; i++) m.at({ rx: (i / n) * Math.PI * 2 + 0.5 }, (d) => {
      const seg = (y0: number, y1: number, paint: Paint): void => {
        dip(d, paint).at({ y: y0, ry: Math.PI / 2 - 0.16 }, (e) => e.extrude([[-c * 0.3, -0.004], [-c * 0.12, -c * 0.055], [c * 0.7, 0], [-c * 0.12, c * 0.055]], y1 - y0));
      };
      if (!near) return seg(r * 0.12, r, o.paint ?? 'metal-painted#d8dadb');
      seg(r * 0.18, r * 0.62, o.paint ?? 'metal-painted#d8dadb');
      seg(r * 0.62, r * 0.78, o.tipPaint ?? 'metal-painted#b3261e');
      seg(r * 0.78, r * 0.9, o.paint ?? 'metal-painted#d8dadb');
      seg(r * 0.9, r, o.tipPaint ?? 'metal-painted#b3261e');
    });
    hidden(m, `${name}.blur`, [0, 0, 0], (d) => d.at({ rz: Math.PI / 2 }, (e) => {
      disc(e.mat('glass', '#a9aeb2'), r * 0.1, r * 0.88, 24);
      disc(e.mat('glass', '#b06055'), r * 0.88, r, 24);
    }));
  });
}

/** Fan inside a fin as node `name`: a duct ring, a hub on stays and many short blades. Axis along x, `w` = thickness of the fin. */
export function shroudedTailRotor(b: ModelBuilderApi, name: string, at: Vec3, o: { r: number; w: number; blades?: number; paint?: Paint }): void {
  const { r, w } = o, n = o.blades ?? 10;
  b.at({ x: at[0], y: at[1], z: at[2], rz: Math.PI / 2 }, (c) => {
    dip(c, o.paint ?? 'metal-painted#e9eaea');
    c.lathe([[r * 1.0, -w * 0.5], [r * 1.14, -w * 0.56], [r * 1.2, -w * 0.35], [r * 1.2, w * 0.35], [r * 1.14, w * 0.56], [r * 1.0, w * 0.5]], { caps: false, segments: 28 });
    dip(c, 'metal-painted#54585c').ao(0.6);
    c.lathe([[r, w * 0.5], [r, -w * 0.5]], { caps: false, segments: 28 });
    c.ao(1);
    if (c.lod === 2) return void c.mat('black').cylinder(r, 0.02);
    c.cylinder(r * 0.26, w * 0.7, { y: -w * 0.35, segments: 14 });
    for (const a of [0.4, 2.5, 4.6]) c.at({ ry: a }, (d) => d.box(r * 0.8, 0.03, 0.07, { x: r * 0.6, y: -w * 0.42 }));
  });
  if (b.lod === 2) return;
  b.node(name, at, (m) => {
    dip(m, 'metal-painted#24272a');
    for (let i = 0; i < n; i++) m.at({ rx: (i / n) * Math.PI * 2 }, (d) => d.at({ y: r * 0.24, ry: 0.9 }, (e) => e.box(r * 0.2, r * 0.74, 0.014)));
  });
}

/** Landing skids: two runners with turned-up toes on two bent cross tubes. Runners stand on y = 0. */
export function skids(b: ModelBuilderApi, o: { track: number; from: number; to: number; belly: number; legs: readonly [number, number]; half: number; paint?: Paint; step?: boolean; r?: number }): void {
  const r = o.r ?? 0.04, x = o.track / 2, paint = o.paint ?? 'metal-painted#2f3338';
  b.mirrorX((c) => {
    dip(c, paint).tube([[x, r + 0.28, o.from - 0.34], [x, r + 0.07, o.from - 0.12], [x, r, o.from + 0.16], [x, r, o.to]], r, { segments: c.lod === 2 ? 4 : 8, elbow: c.lod === 2 ? 0 : 0.2 });
    if (c.detail) {
      dip(c, 'steel');
      for (const z of o.legs) c.box(r * 1.6, 0.012, 0.5, { x, z });
      if (o.step) dip(c, 'metal-painted#24272a').box(0.2, 0.025, 0.7, { x: x - 0.13, y: o.belly * 0.62, z: (o.legs[0] + o.legs[1]) / 2 - 0.1, bevel: 0.006 });
    }
    c.collideBox(r * 2, r * 2, o.to - o.from + 0.2, { x, z: (o.from + o.to) / 2 });
  });
  dip(b, paint);
  for (const z of o.legs) b.tube([[-x, r, z], [-x + 0.16, o.belly * 0.55, z], [-o.half * 0.55, o.belly + 0.06, z], [o.half * 0.55, o.belly + 0.06, z], [x - 0.16, o.belly * 0.55, z], [x, r, z]], r * 0.95, { segments: b.lod === 2 ? 4 : 8, elbow: b.lod === 2 ? 0 : 0.24 });
}
