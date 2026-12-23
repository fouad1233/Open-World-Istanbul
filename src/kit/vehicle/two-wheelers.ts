/** Complete two-wheelers: scooter, motorcycle, bicycle and electric kick scooter. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { bikeIndicators, bikeLamp, bikeSeat, bikeTail, bikeWheel, forkLegs, frontAxle, handlebar, mudguard, onFork, plate, rearAxle, sideStand, turning, type BikeFrame, type BikeRim } from './bikes.ts';
import { lerp } from './curve.ts';
import { pod, slab } from './forms.ts';

export interface ScooterLook {
  frame: BikeFrame;
  /** `city` = modern with sharp shields, `retro` = round steel body, `maxi` = tall windscreen and long seat. */
  style?: 'city' | 'retro' | 'maxi';
  rim?: BikeRim;
  rimColor?: string;
  seat?: string;
  /** Colour of floor and inner shield. */
  trim?: string;
  plate?: string | null;
  screen?: number;
}

/** Usual scooter geometry: small wheels, flat floor. */
export const scooterFrame = (base = 1.29, radius = 0.225): BikeFrame => ({ base, front: { radius, width: 0.1 }, rear: { radius: radius * 0.98, width: 0.115 }, rake: 0.46, head: [0.86, -base / 2 + 0.3] });

/** Scooter with step-through floor; the seat surface lies at 0.78 m, the carrier point behind the seat at z = base / 2 + 0.12. */
export function scooter(b: ModelBuilderApi, look: ScooterLook): void {
  const f = look.frame, style = look.style ?? 'city', trim = look.trim ?? '#1e1f22', half = f.base / 2, retro = style === 'retro', near = b.lod === 0;
  const [, ry, rz] = rearAxle(f);
  bikeWheel(b, f, 'rear', look.rim ?? 'cast', { color: look.rimColor, disc: 0 });
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', look.rim ?? 'cast', { color: look.rimColor, disc: 0.1 });
    forkLegs(c, f, { x: 0.068, top: 0.62, r: 0.017 });
    if (retro) mudguard(c, f, 'front', -0.35, 2.75, { width: 0.18, gap: 0.03 });
    else mudguard(c, f, 'front', 0.35, 2.5, { width: 0.135, gap: 0.02 });
    c.mat('paint').ao(0.8).tube([onFork(f, 0.58), onFork(f, 0.97)], 0.042, { segments: near ? 10 : 4 });
    // Cowl around the bar with lamp and instruments.
    const top = onFork(f, 1.0), [, y, z] = top;
    c.mat('paint').ao(1);
    pod(c, [{ at: z - 0.122, y: y - 0.015, w: 0.08, h: 0.04, n: 2.2 }, { at: z - 0.108, y: y - 0.01, w: 0.24, h: 0.17, n: 2.4 }, { at: z - 0.03, y: y + 0.01, w: 0.34, h: 0.15, n: 2.6 }, { at: z + 0.05, y: y + 0.015, w: 0.27, h: 0.11, n: 3 }], { segments: 18 });
    c.mat('black');
    if (near) {
      c.at({ y: y + 0.045, z: z + 0.045, rx: 0.75 }, (d) => d.box(0.2, 0.012, 0.09, { bevel: 0.004 }).mat('window', '#1c3c55').box(0.15, 0.002, 0.06, { y: 0.0115, skip: 'kflrb' }).mat('led-white').box(0.05, 0.001, 0.02, { y: 0.0135, x: 0.03 }));
    }
    bikeLamp(c, [0, y - (retro ? 0.0 : 0.02), z - 0.148], retro ? 0.13 : 0.19, retro ? 0.13 : 0.085, { shell: 'paint', n: retro ? 2 : 2.8 });
    handlebar(c, [0, y + 0.01, z + 0.0], 0.335, { rise: 0.025, back: 0.07, mirrors: retro ? 'round' : true });
    if (look.screen) windscreen(c, [0, y + 0.03, z - 0.08], 0.34, look.screen);
  });
  // Leg shield: a bent sheet between nose and floor.
  const shield = (k: number, thick: number): Array<{ at: number; y: number; w: number; h: number; n: number }> => {
    const w = retro ? 0.4 : 0.36, foot = -half + 0.36;
    return [[0.3, foot + 0.05, w * 0.72], [0.42, foot - 0.02, w * 0.94], [0.6, foot - 0.03, w], [0.8, foot + 0.01, w * 0.98], [0.93, foot + 0.07, w * 0.62]].map(([y, z, ww]) => ({ at: y!, y: z! + k, w: ww!, h: thick, n: 3 }));
  };
  b.mat('paint').ao(1);
  pod(b, shield(0, 0.09), { axis: 'y', segments: 18 });
  b.mat('plastic', trim);
  pod(b, shield(0.05, 0.04), { axis: 'y', segments: 18 });
  if (!retro) {
    // Pointed nose under the lamp with position lights.
    b.mat('paint');
    pod(b, [{ at: -half + 0.09, y: 0.71, w: 0.05, h: 0.1, n: 2.4 }, { at: -half + 0.13, y: 0.71, w: 0.17, h: 0.21, n: 2.6 }, { at: -half + 0.22, y: 0.7, w: 0.28, h: 0.34, n: 2.8 }, { at: -half + 0.36, y: 0.69, w: 0.35, h: 0.46, n: 3 }], { segments: 18 });
    if (b.lod < 2) b.mirrorX((c) => c.mat('headlight', '#f0f4fa').at({ x: 0.092, y: 0.735, z: -half + 0.14, ry: -0.72, rz: 0.4 }, (d) => d.box(0.085, 0.014, 0.012)));
  } else pod(b.mat('paint'), [{ at: 0.5, y: -half + 0.31, w: 0.05, h: 0.05 }, { at: 0.62, y: -half + 0.29, w: 0.1, h: 0.14, n: 2.6 }, { at: 0.84, y: -half + 0.34, w: 0.12, h: 0.14, n: 2.6 }, { at: 0.93, y: -half + 0.4, w: 0.08, h: 0.08 }], { axis: 'y', segments: 12 });
  // Floor.
  plate(b, [[-half + 0.34, 0.27], [half - 0.32, 0.27], [half - 0.3, 0.33], [-half + 0.36, 0.33]], 0.3, 'plastic', trim);
  if (near) b.mat('rubber').ring(1, 0, (c) => {
    for (const x of [-0.09, -0.03, 0.03, 0.09]) c.box(0.022, 0.006, 0.26, { x, y: 0.328, z: 0.02 });
  });
  // Rear body.
  const tail = rz + (style === 'maxi' ? 0.4 : 0.3);
  b.mat('paint').ao(1);
  pod(b, [
    { at: half - 0.4, y: 0.52, w: 0.17, h: 0.36, n: 3 }, { at: half - 0.32, y: 0.53, w: retro ? 0.3 : 0.25, h: 0.4, n: 3 }, { at: half - 0.12, y: retro ? 0.53 : 0.57, w: retro ? 0.42 : 0.32, h: retro ? 0.4 : 0.31, n: 2.8 },
    { at: half + 0.1, y: retro ? 0.55 : 0.62, w: retro ? 0.4 : 0.29, h: retro ? 0.34 : 0.23, n: 2.8 }, { at: tail - 0.06, y: 0.67, w: retro ? 0.24 : 0.2, h: retro ? 0.16 : 0.13, n: 2.6 }, { at: tail, y: 0.69, w: 0.1, h: 0.07, n: 2.4 },
  ], { segments: 20 });
  bikeSeat(b, [[half - 0.44, 0.75, 0.17], [half - 0.38, 0.775, 0.24], [half - 0.18, 0.785, 0.3], [half - 0.02, 0.8, 0.28], [half + 0.02, 0.83, 0.26], [half + 0.16, 0.84, 0.23], [tail - 0.04, 0.82, 0.14]], 0.125, look.seat);
  mudguard(b, f, 'rear', 1.1, 2.6, { material: 'plastic', tint: trim, gap: 0.025 });
  // Engine and gearbox left of the wheel, exhaust on the right.
  engineArm(b, f, near);
  exhaustCan(b, [0.13, ry + 0.09, rz - 0.18], [0.155, ry + 0.17, rz + 0.24], 0.052);
  sideStand(b, 0.26, 0.02);
  bikeTail(b, [0, 0.69, tail + 0.005], look.plate ?? null, { w: 0.17 });
  bikeIndicators(b, 0.17, 0.66, tail - 0.05);
  if (!retro) bikeIndicators(b, 0.19, 0.74, -half + 0.24);
}

function engineArm(b: ModelBuilderApi, f: BikeFrame, near: boolean): void {
  const [, ry, rz] = rearAxle(f);
  b.mat('metal-painted', '#54585c').ao(0.75).at({ x: -0.105 }, (c) => slab(c, [[rz - 0.42, ry + 0.02], [rz - 0.02, ry - 0.075], [rz + 0.07, ry], [rz, ry + 0.085], [rz - 0.4, ry + 0.17]], 0.07, 0.014));
  if (!near) return;
  b.mat('iron-black').box(0.17, 0.15, 0.2, { y: ry + 0.02, z: rz - 0.36, bevel: 0.02 });
  b.mirrorX((c) => c.mat('chrome').tube([[0.09, ry + 0.02, rz + 0.03], [0.09, ry + 0.36, rz + 0.1]], 0.012, { segments: 6 }).mat('iron-black').tube(coil([0.09, ry + 0.08, rz + 0.042], [0.09, ry + 0.3, rz + 0.088], 0.026, 6), 0.005, { segments: 4 }));
}

/** Helix between two points: springs. */
function coil(a: Vec3, c: Vec3, r: number, turns: number): Vec3[] {
  const n = turns * 7;
  return Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const t = i / n, w = t * turns * Math.PI * 2;
    return [lerp(a[0], c[0], t) + Math.cos(w) * r, lerp(a[1], c[1], t), lerp(a[2], c[2], t) + Math.sin(w) * r];
  });
}

/** Silencer between two points with a dark end pipe. */
function exhaustCan(b: ModelBuilderApi, from: Vec3, to: Vec3, r: number, material = 'steel'): void {
  const mid = (t: number): Vec3 => [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)], o = { segments: b.lod === 0 ? 12 : b.lod === 1 ? 6 : 4 };
  b.mat(material, material === 'steel' ? '#3f4245' : undefined).ao(1).tube([mid(0), mid(0.12), mid(1)], r, o);
  if (b.lod === 0) b.mat('chrome').tube([mid(0.98), mid(1.06)], r * 0.5, o).mat('chrome').tube([mid(0.3), mid(0.75)], r * 1.08, o);
  b.anchor('exhaust', mid(1.08), Math.PI);
}

function windscreen(b: ModelBuilderApi, [x, y, z]: Vec3, w: number, h: number): void {
  if (b.lod === 2) return;
  const n = 6, rows = 3, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
    const s = (i / n) * 2 - 1, t = j / rows, ww = w * (1 - 0.3 * t * t);
    pos.push(x + (s * ww) / 2, y + h * t - 0.05 * h * s * s * t, z + 0.35 * h * t + 0.06 * s * s);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const p = j * (n + 1) + i;
    idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2);
  }
  b.mat('glass', '#8ea3ad').ao(1).mesh(pos, idx);
}

export interface MotorcycleLook {
  frame: BikeFrame;
  /** `naked` = open engine, `sport` = full fairing, `cruiser` = low and long, `enduro` = tall with beak. */
  style?: 'naked' | 'sport' | 'cruiser' | 'enduro' | 'classic';
  rim?: BikeRim;
  rimColor?: string;
  seat?: string;
  plate?: string | null;
  engine?: 'single' | 'twin' | 'four' | 'vee';
}

/** Motorcycle geometry by style. */
export const motorcycleFrame = (style: MotorcycleLook['style'] = 'naked', base = 1.42): BikeFrame => {
  const tall = style === 'enduro', low = style === 'cruiser';
  return { base: low ? base + 0.2 : base, front: { radius: tall ? 0.345 : 0.305, width: tall ? 0.09 : low ? 0.13 : 0.12 }, rear: { radius: tall ? 0.33 : 0.315, width: tall ? 0.13 : 0.18 }, rake: low ? 0.58 : tall ? 0.47 : 0.42, head: [tall ? 0.98 : low ? 0.82 : 0.88, -(low ? base + 0.2 : base) / 2 + (low ? 0.43 : tall ? 0.36 : 0.3)] };
};

/** Motorcycle with frame, engine, tank, seat and tail in five characters. */
export function motorcycle(b: ModelBuilderApi, look: MotorcycleLook): void {
  const f = look.frame, style = look.style ?? 'naked', half = f.base / 2, near = b.lod === 0, [hy, hz] = f.head, [, ry, rz] = rearAxle(f), low = style === 'cruiser' ? -0.1 : style === 'enduro' ? 0.09 : 0;
  const rim = look.rim ?? (style === 'classic' || style === 'enduro' || style === 'cruiser' ? 'wire' : 'cast');
  bikeWheel(b, f, 'rear', rim, { color: look.rimColor, disc: 0.11 });
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', rim, { color: look.rimColor, disc: 0.15 });
    forkLegs(c, f, { x: 0.1, top: hy + 0.05, r: 0.025, upside: style === 'sport' || style === 'naked', material: style === 'cruiser' || style === 'classic' ? 'steel' : undefined });
    mudguard(c, f, 'front', style === 'enduro' ? 1.2 : 0.7, 2.6, { gap: style === 'enduro' ? 0.12 : 0.02, width: 0.14 });
    const [, y, z] = onFork(f, hy + 0.1);
    const wide = style === 'enduro' ? 0.42 : style === 'sport' ? 0.33 : 0.39;
    // Risers carry the bar.
    const bar: Vec3 = [0, y + (style === 'sport' ? -0.08 : 0.02), z];
    if (near) c.mirrorX((d) => d.mat('iron-black').tube([onFork(f, hy + 0.01, 0, 0.04), [0.04, bar[1], bar[2]]], 0.014, { segments: 6 }));
    handlebar(c, bar, wide, { rise: style === 'cruiser' ? 0.16 : style === 'sport' ? 0 : 0.07, back: style === 'cruiser' ? 0.28 : 0.1, mirrors: style === 'sport' ? false : style === 'classic' || style === 'cruiser' ? 'round' : true, material: style === 'cruiser' || style === 'classic' ? 'chrome' : undefined });
    if (style !== 'sport') {
      const [, ly, lz] = onFork(f, hy - 0.04, 0.16);
      if (near) c.mirrorX((d) => d.mat('iron-black').tube([onFork(f, hy - 0.02, 0.04, 0.08), [0.075, ly, lz + 0.05]], 0.009, { segments: 5 }));
      bikeLamp(c, [0, ly, lz], style === 'naked' ? 0.17 : 0.17, style === 'naked' ? 0.12 : 0.17, { shell: style === 'classic' || style === 'cruiser' ? 'chrome' : 'black', n: style === 'naked' ? 3 : 2 });
      if (near) for (const x of style === 'naked' ? [0] : [-0.05, 0.05]) c.at({ x, y: y - 0.01, z: z - 0.07, rx: 0.8 }, (d) => d.mat('black').cylinder(0.042, 0.03, { segments: 14 }).mat('glass-lit', '#dfe7ee').lathe([[0.038, 0.031], [0.034, 0.033]], { segments: 14, caps: false }));
      bikeIndicators(c, 0.17, ly, lz + 0.09);
    }
  });
  // Frame: backbone, cradle and swing arm.
  const o = { segments: near ? 7 : 4 }, seatY = 0.76 + low, frameMat = style === 'naked' ? '#8f1a1f' : '#1d1e20';
  b.mirrorX((c) => {
    c.mat('metal-painted', frameMat).ao(0.9).tube([[0.03, hy - 0.03, hz], [0.12, seatY - 0.08, -0.12], [0.12, seatY - 0.12, 0.24], [0.085, ry + 0.12, 0.3]], 0.017, o);
    if (b.lod < 2) c.tube([[0.03, hy - 0.1, hz - 0.02], [0.11, 0.42, -0.34], [0.12, 0.26, -0.18], [0.12, 0.26, 0.22], [0.085, ry + 0.1, 0.3]], 0.015, o).tube([[0.1, seatY - 0.14, 0.22], [0.09, seatY - 0.0, rz + 0.02]], 0.012, o);
    c.mat('metal-painted', '#4a4d51').tube([[0.105, ry + 0.09, 0.26], [f.rear.width / 2 + 0.05, ry, rz]], 0.024, o);
    if (near) c.mat('iron-black').tube([[0.1, 0.33, 0.24], [0.17, 0.32, 0.25]], 0.011, { segments: 5 });
  });
  engineBlock(b, look.engine ?? (style === 'cruiser' ? 'vee' : style === 'sport' ? 'four' : 'twin'), near);
  if (near) b.mat('iron-black').tube([[-0.07, ry + 0.05, rz], [-0.07, 0.42, 0.22]], 0.009, { segments: 4 }).tube([[-0.07, ry - 0.05, rz], [-0.07, 0.33, 0.22]], 0.009, { segments: 4 });
  // Tank and seat.
  b.mat('paint').ao(1);
  const t = seatY + 0.13, tz = hz + 0.12;
  pod(b, [{ at: tz - 0.02, y: t - 0.01, w: 0.12, h: 0.14, n: 2.4 }, { at: tz + 0.05, y: t - 0.01, w: 0.24, h: 0.26, n: 2.6 }, { at: tz + 0.2, y: t - 0.02, w: 0.31, h: 0.31, n: 2.7 }, { at: tz + 0.36, y: t - 0.07, w: 0.24, h: 0.25, n: 2.8 }, { at: tz + 0.5, y: t - 0.13, w: 0.17, h: 0.14, n: 2.6 }], { segments: 18 });
  // Airbox and side covers close the triangle under the seat.
  if (b.lod < 2) pod(b.mat('black').ao(0.6), [{ at: -0.02, y: seatY - 0.2, w: 0.14, h: 0.14, n: 4 }, { at: 0.08, y: seatY - 0.17, w: 0.2, h: 0.24, n: 4 }, { at: 0.3, y: seatY - 0.13, w: 0.21, h: 0.2, n: 4 }, { at: 0.42, y: seatY - 0.1, w: 0.14, h: 0.12, n: 4 }], { segments: 12 });
  if (near) b.mat('chrome').cylinder(0.034, 0.012, { y: t + 0.135, z: tz + 0.2, segments: 14 });
  const tail = style === 'cruiser' ? rz + 0.05 : rz + 0.18, up = style === 'sport' ? 0.12 : style === 'naked' ? 0.08 : 0.02;
  bikeSeat(b, [[tz + 0.4, seatY + 0.02, 0.15], [tz + 0.46, seatY + 0.03, 0.22], [tz + 0.62, seatY + 0.02, 0.28], [tz + 0.72, seatY + 0.045, 0.24], [tz + 0.78, seatY + 0.05 + up, 0.22], [tail - 0.12, seatY + 0.06 + up, 0.17], [tail - 0.06, seatY + 0.05 + up, 0.1]], 0.085, look.seat);
  if (style === 'naked' || style === 'sport' || style === 'enduro') {
    b.mat('paint');
    pod(b, [{ at: tz + 0.62, y: seatY - 0.05, w: 0.2, h: 0.1, n: 3 }, { at: rz - 0.05, y: seatY - 0.02 + up, w: 0.22, h: 0.11, n: 3 }, { at: tail, y: seatY + 0.02 + up, w: 0.11, h: 0.05, n: 3 }], { segments: 14 });
    if (b.lod < 2) mudguard(b, f, 'rear', 1.5, 2.45, { material: 'black', gap: 0.03, width: 0.13 });
  } else mudguard(b, f, 'rear', 0.9, 2.9, { gap: 0.035, width: f.rear.width + 0.05 });
  if (style === 'sport') fairing(b, f, near);
  if (style === 'enduro') {
    b.mat('paint');
    slab(b, [[hz - 0.46, hy - 0.13], [hz - 0.08, hy - 0.05], [hz - 0.02, hy + 0.05], [hz - 0.12, hy + 0.06]], 0.12, 0.012);
    windscreen(b, [0, hy + 0.12, hz - 0.12], 0.28, 0.26);
  }
  if (style === 'cruiser') b.mirrorX((c) => exhaustCan(c, [0.17, 0.27, -0.05], [0.19, 0.3, rz + 0.1], 0.045, 'chrome'));
  else exhaustCan(b, [0.15, 0.34, 0.2], [0.17, 0.42 + up * 2, rz + 0.12], 0.055, style === 'classic' ? 'chrome' : 'steel');
  sideStand(b, 0.3, 0.05);
  bikeTail(b, [0, seatY + 0.015 + up, tail + 0.01], look.plate ?? null, { w: 0.12, drop: 0.17 });
  bikeIndicators(b, 0.15, seatY - 0.02 + up, tail - 0.03);
}

function engineBlock(b: ModelBuilderApi, kind: NonNullable<MotorcycleLook['engine']>, near: boolean): void {
  b.mat('metal-painted', '#3b3e42').ao(0.7).box(0.27, 0.2, 0.36, { y: 0.27, z: 0.0, bevel: near ? 0.04 : 0 });
  const wide = kind === 'four' ? 0.36 : kind === 'single' ? 0.13 : 0.22;
  const tilt = kind === 'vee' ? [-0.45, 0.45] : [-0.28];
  for (const rx of tilt) b.at({ y: 0.44, z: rx * 0.22, rx }, (c) => {
    c.mat('metal-painted', '#6b6f74').box(wide * 0.86, 0.22, 0.15);
    if (near) for (let i = 0; i < 6; i++) c.box(wide, 0.007, 0.2, { y: 0.02 + i * 0.03 });
    c.mat('chrome').box(wide * 0.9, 0.05, 0.17, { y: 0.2, bevel: near ? 0.015 : 0 });
  });
  if (!near) return;
  b.mirrorX((c) => c.mat('steel').at({ x: 0.13, y: 0.35, z: 0.03, rz: -Math.PI / 2 }, (d) => d.lathe([[0.085, 0], [0.08, 0.022], [0.05, 0.03], [0, 0.03]], { segments: 18, caps: false })));
  const pipes = kind === 'four' ? [-0.12, -0.04, 0.04, 0.12] : kind === 'single' ? [0] : [-0.05, 0.05];
  if (kind !== 'vee') for (const x of pipes) b.mat('chrome').tube([[x, 0.52, -0.14], [x, 0.47, -0.27], [x * 0.9, 0.3, -0.28], [x * 0.6 + 0.04, 0.2, -0.1], [0.12, 0.22, 0.12], [0.15, 0.34, 0.2]], 0.018, { segments: 7 });
  else b.mat('chrome').tube([[0.08, 0.6, -0.22], [0.15, 0.55, -0.3], [0.18, 0.32, -0.2], [0.17, 0.27, -0.05]], 0.02, { segments: 7 }).tube([[0.08, 0.6, 0.2], [0.17, 0.5, 0.18], [0.18, 0.34, 0.1], [0.17, 0.27, 0.2]], 0.02, { segments: 7 });
}

function fairing(b: ModelBuilderApi, f: BikeFrame, near: boolean): void {
  const [hy, hz] = f.head;
  b.mat('paint').ao(1);
  // Nose and side panels; the lower part closes the engine.
  pod(b, [{ at: hz - 0.36, y: hy - 0.06, w: 0.08, h: 0.06, n: 2.4 }, { at: hz - 0.28, y: hy - 0.05, w: 0.25, h: 0.2, n: 2.7 }, { at: hz - 0.12, y: hy - 0.03, w: 0.38, h: 0.3, n: 3 }, { at: hz + 0.02, y: hy - 0.02, w: 0.42, h: 0.26, n: 3.2 }], { segments: 20, open: near });
  b.mirrorX((c) => c.at({ x: 0.21, y: 0.5, rz: 0.1 }, (d) => slab(d, [[hz - 0.16, hy - 0.6], [hz + 0.18, hy - 0.64], [0.02, 0.1], [0.24, 0.0], [0.2, -0.24], [-0.1, -0.33], [-0.34, -0.2], [-0.36, 0.05]], 0.02, 0.006)));
  if (near) b.mirrorX((c) => c.mat('black').at({ x: 0.223, y: 0.5, rz: 0.1 }, (d) => {
    for (let i = 0; i < 3; i++) slab(d, [[-0.18 + i * 0.09, 0.12 - i * 0.03], [-0.14 + i * 0.09, 0.12 - i * 0.03], [-0.08 + i * 0.09, -0.08 - i * 0.02], [-0.12 + i * 0.09, -0.08 - i * 0.02]], 0.006);
  }));
  b.mirrorX((c) => c.mat('headlight', '#e8eef5').at({ x: 0.075, y: hy - 0.045, z: hz - 0.292, ry: -0.42, rz: 0.2 }, (d) => d.box(0.105, 0.032, 0.02, { bevel: near ? 0.006 : 0 })));
  windscreen(b, [0, hy + 0.06, hz - 0.2], 0.3, 0.2);
  if (near) b.mirrorX((c) => c.mat('paint').tube([[0.19, hy + 0.02, hz - 0.1], [0.27, hy + 0.09, hz - 0.12]], 0.008, { segments: 5 }).at({ x: 0.31, y: hy + 0.1, z: hz - 0.12 }, (d) => pod(d, [{ at: -0.03, w: 0.05, h: 0.03 }, { at: 0, w: 0.12, h: 0.06, n: 3 }, { at: 0.012, w: 0.12, h: 0.06, n: 3 }], { segments: 10 })));
}

export interface BicycleLook {
  frame: BikeFrame;
  /** `city` = upright with mudguards, basket and rack, `road` = drop bars, `mountain` = thick tyres and suspension. */
  style?: 'city' | 'road' | 'mountain';
  tyre?: string;
  basket?: boolean;
}

/** Bicycle geometry by style. */
export const bicycleFrame = (style: BicycleLook['style'] = 'city', base = 1.08): BikeFrame => ({ base, front: { radius: 0.34, width: style === 'mountain' ? 0.056 : style === 'road' ? 0.026 : 0.038 }, rear: { radius: 0.34, width: style === 'mountain' ? 0.056 : style === 'road' ? 0.026 : 0.038 }, rake: 0.31, head: [0.78, -base / 2 + 0.2] });

/** Bicycle; saddle at 0.95 m. Pedals and chain ring turn as node `crank`. */
export function bicycle(b: ModelBuilderApi, look: BicycleLook): void {
  const f = look.frame, style = look.style ?? 'city', [hy, hz] = f.head, [, ry, rz] = rearAxle(f), near = b.lod === 0;
  const o = { segments: near ? 8 : 4 }, saddle: Vec3 = [0, 0.93, 0.22], bottom: Vec3 = [0, 0.29, 0.06], low = onFork(f, 0.62), top = onFork(f, hy + 0.02);
  bikeWheel(b, f, 'rear', 'wire', { color: '#a9adb1', wall: look.tyre });
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', 'wire', { color: '#a9adb1', wall: look.tyre, disc: style === 'mountain' ? 0.08 : 0 });
    if (style === 'mountain') forkLegs(c, f, { x: 0.05, top: 0.66, r: 0.016 });
    else c.mirrorX((d) => d.mat('paint').ao(1).tube([[0.012, 0.64, low[2]], [0.032, 0.6, low[2] - 0.02], [0.036, f.front.radius, -f.base / 2]], 0.011, o));
    const [, y, z] = onFork(f, 0.98);
    c.mat('steel').tube([onFork(f, hy), [0, y, z], [0, y + 0.01, z - 0.06]], 0.013, o);
    if (style === 'road') c.mirrorX((d) => d.mat('rubber', '#1c1c1e').tube([[0, y + 0.01, z - 0.06], [0.2, y + 0.01, z - 0.06], [0.21, y, z - 0.15], [0.21, y - 0.09, z - 0.17], [0.21, y - 0.13, z - 0.08]], 0.013, o));
    else handlebar(c, [0, y + 0.01, z - 0.05], style === 'city' ? 0.29 : 0.34, { rise: style === 'city' ? 0.06 : 0.02, back: style === 'city' ? 0.2 : 0.05, material: 'steel' });
    if (style === 'city') {
      mudguard(c, f, 'front', 0.4, 3.2, { width: 0.055, gap: 0.014 });
      bikeLamp(c, [0, 0.82, -f.base / 2 + 0.06], 0.06, 0.06, { shell: 'chrome' });
      if (look.basket !== false) basket(c, [0, 0.76, -f.base / 2 + 0.0]);
    }
  });
  b.mat('paint').ao(1).tube([low, top], 0.018, o);
  if (style === 'city') b.tube([onFork(f, 0.75), [0, 0.5, -0.12], [0, 0.42, 0.1]], 0.016, o);
  else b.tube([onFork(f, 0.76), [0, 0.74, 0.17]], 0.015, o);
  b.tube([onFork(f, 0.66), bottom], 0.018, o).tube([bottom, [0, 0.78, 0.19]], 0.015, o);
  b.mirrorX((c) => c.mat('paint').tube([bottom, [0.05, ry, rz]], 0.009, o).tube([[0, 0.72, 0.17], [0.05, ry, rz]], 0.008, o));
  b.mat('steel').tube([[0, 0.76, 0.185], [0, saddle[1] - 0.05, saddle[2] - 0.01]], 0.012, o);
  bikeSeat(b, [[saddle[2] - 0.15, 0.93, 0.03], [saddle[2] - 0.05, 0.935, 0.05], [saddle[2] + 0.06, 0.945, style === 'city' ? 0.18 : 0.13], [saddle[2] + 0.11, 0.945, 0.1]], 0.05, style === 'city' ? '#5b3a22' : '#1b1b1d');
  if (b.lod < 2) crank(b, bottom, near);
  if (near) b.mat('iron-black').tube([[0.045, bottom[1] + 0.085, bottom[2]], [0.045, ry + 0.03, rz]], 0.004, { segments: 3 }).tube([[0.045, bottom[1] - 0.085, bottom[2]], [0.045, ry - 0.03, rz]], 0.004, { segments: 3 });
  if (style === 'city') {
    mudguard(b, f, 'rear', 0.2, 2.9, { width: 0.055, gap: 0.014 });
    if (near) b.mat('iron-black').box(0.12, 0.012, 0.34, { y: 0.73, z: rz + 0.05 }).mirrorX((c) => c.tube([[0.055, 0.73, rz + 0.12], [0.05, ry, rz]], 0.005, { segments: 4 }));
    b.mat('taillight').box(0.05, 0.035, 0.02, { y: 0.69, z: rz + 0.23 });
  }
}

function crank(b: ModelBuilderApi, at: Vec3, near: boolean): void {
  const draw = (c: ModelBuilderApi): void => {
    c.mat('steel').at({ x: 0.045, rz: -Math.PI / 2 }, (d) => d.lathe([[0.09, 0], [0.09, 0.004], [0.055, 0.004]], { segments: near ? 24 : 8, caps: false }).lathe([[0.055, 0], [0.09, 0]], { segments: near ? 24 : 8, caps: false }));
    for (const s of [-1, 1]) c.box(0.014, 0.17, 0.022, { x: s * 0.07, y: s > 0 ? 0 : -0.17 }).mat('rubber').box(0.09, 0.02, 0.08, { x: s * 0.125, y: s * 0.17 - 0.01 }).mat('steel');
  };
  if (near) b.node('crank', at, draw);
  else b.at(at[0], at[1], at[2], draw);
}

function basket(b: ModelBuilderApi, [x, y, z]: Vec3): void {
  if (b.lod > 0) return;
  b.mat('wood-light', '#a5743c').ao(1);
  const ring = (k: number, h: number): Vec3[] => [[-0.17, -0.11], [0.17, -0.11], [0.17, 0.11], [-0.17, 0.11]].map(([px, pz]) => [x + px! * k, y + h, z - 0.06 + pz! * k]);
  for (let i = 0; i < 5; i++) b.tube(ring(0.8 + i * 0.05, i * 0.05), 0.006, { segments: 4, closed: true });
  b.box(0.27, 0.008, 0.17, { x, y, z: z - 0.06 });
  for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]] as const) b.tube([[x + px * 0.136, y, z - 0.06 + pz * 0.088], [x + px * 0.17, y + 0.2, z - 0.06 + pz * 0.11]], 0.006, { segments: 4 });
}

/** Rental kick scooter: stem, deck, tiny wheels. Rider stands on the deck at y = 0.17. */
export const kickFrame = (): BikeFrame => ({ base: 0.92, front: { radius: 0.12, width: 0.055 }, rear: { radius: 0.12, width: 0.055 }, rake: 0.2, head: [0.32, -0.42] });

/** Electric kick scooter in the colour of an invented rental firm. */
export function kickScooter(b: ModelBuilderApi, f: BikeFrame = kickFrame(), stem = '#1d1e20'): void {
  const near = b.lod === 0, o = { segments: near ? 9 : 4 };
  bikeWheel(b, f, 'rear', 'solid', { color: '#2b2d30' });
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', 'solid', { color: '#2b2d30' });
    c.mirrorX((d) => d.mat('metal-painted', stem).ao(1).tube([[0.045, f.front.radius, -f.base / 2], [0.045, 0.24, -f.base / 2 + 0.02], [0.01, 0.29, f.head[1] - 0.01]], 0.012, o));
    c.mat('paint').tube([onFork(f, 0.3), onFork(f, 1.1)], 0.026, o);
    mudguard(c, f, 'front', 0.7, 2.6, { width: 0.08, gap: 0.014, material: 'metal-painted', tint: stem });
    const [, y, z] = onFork(f, 1.12);
    handlebar(c, [0, y, z], 0.25, { rise: 0.01, back: 0.03 });
    if (b.lod < 2) c.mat('black').box(0.09, 0.04, 0.07, { y: y - 0.01, z, bevel: near ? 0.01 : 0 }).mat('headlight').box(0.05, 0.025, 0.012, { y: y - 0.05, z: z - 0.045 });
    if (near) c.mat('led-green').box(0.03, 0.002, 0.02, { y: y + 0.031, z });
  });
  plate(b, [[-0.36, 0.13], [0.36, 0.11], [0.42, 0.15], [-0.36, 0.175]], 0.17, 'metal-painted', stem);
  if (near) b.mat('rubber', '#34363a').box(0.145, 0.004, 0.62, { y: 0.163 });
  b.mat('metal-painted', stem).tube([[0, 0.15, -0.35], onFork(f, 0.3)], 0.024, o);
  mudguard(b, f, 'rear', 1.0, 2.7, { width: 0.075, gap: 0.014, material: 'paint' });
  b.mat('taillight').box(0.045, 0.02, 0.012, { y: 0.27, z: f.base / 2 + 0.09 });
}
