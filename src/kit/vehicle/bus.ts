/** What makes a box body a bus: seats, poles, driver's place, destination signs, bellows, mirrors, roof units. */
import type { ModelBuilderApi, SeatDef, Vec2, Vec3 } from '@contracts';
import type { BoxBody } from './box.ts';
import { lerp } from './curve.ts';
import { cushion, pod, slab } from './forms.ts';
import { lettering, letteringWidth } from './lettering.ts';
import { onSurface } from './surface.ts';

/** Row of seats: z, floor height, seats left and right of the aisle, and whether they look backwards. */
export interface BusRow {
  z: number;
  floor: number;
  left: 0 | 1 | 2;
  right: 0 | 1 | 2;
  back?: boolean;
}

export interface BusCabin {
  /** Floor along z as steps: `[from z, height]`, front to back. */
  floor: ReadonlyArray<readonly [z: number, y: number]>;
  rows: readonly BusRow[];
  /** z of vertical grab poles beside the aisle. */
  poles?: readonly number[];
  /** Height of the hand rails under the ceiling. */
  rail?: number;
  seat?: string;
  seatShell?: string;
  pole?: string;
  /** Hip point of the driver. */
  driver: Vec3;
}

/** One plastic bus seat with a cloth pad; origin on the floor under the hip, looks to -Z. */
export function busSeat(b: ModelBuilderApi, cloth: string, shell: string): void {
  b.mat('plastic', shell).ao(0.85);
  slab(b, [[-0.24, 0.4], [0.17, 0.38], [0.27, 0.98], [0.32, 0.98], [0.22, 0.34], [-0.24, 0.35]], 0.42);
  b.mat('fabric', cloth).ao(1);
  slab(b, [[-0.235, 0.435], [0.13, 0.41], [0.235, 0.93], [0.262, 0.93], [0.165, 0.38], [-0.235, 0.402]], 0.36);
  b.mat('steel').box(0.05, 0.36, 0.3, { x: 0, z: 0, skip: 'tb' });
}

/** Floor, seats, poles, driver's desk and steering wheel of a bus. Only drawn close by. */
export function busCabin(b: ModelBuilderApi, box: BoxBody, plan: BusCabin): void {
  if (!b.detail) return;
  const { length: L, width: W, height: H } = box.shape, half = W / 2 - 0.09, end = L / 2 - 0.16;
  b.mat('rubber', '#4a4d52').ao(0.7);
  plan.floor.forEach(([z, y], i) => {
    const to = plan.floor[i + 1]?.[0] ?? end, up = (plan.floor[i + 1]?.[1] ?? y) - y;
    b.box(half * 2, 0.02, to - z, { y: y - 0.02, z: (z + to) / 2 });
    if (up > 0.01) b.box(half * 2, up, 0.02, { y, z: to });
  });
  // Two light strips under the ceiling.
  b.mirrorX((c) => c.mat('lamp', '#f4f1e6').ao(1).box(0.12, 0.012, L - 1.8, { x: half * 0.52, y: H - 0.19, skip: 't' }));
  const cloth = plan.seat ?? '#27406b', shell = plan.seatShell ?? '#70757b';
  for (const row of plan.rows) {
    const xs = [...(row.left ? [-half + 0.25] : []), ...(row.left === 2 ? [-half + 0.7] : []), ...(row.right ? [half - 0.25] : []), ...(row.right === 2 ? [half - 0.7] : [])];
    for (const x of xs) b.at({ x, y: row.floor, z: row.z, ry: row.back ? Math.PI : 0 }, (c) => busSeat(c, cloth, shell));
  }
  const rail = plan.rail ?? H - 0.42;
  b.mat('metal-painted', plan.pole ?? '#d8b21a').ao(1);
  const floorAt = (z: number): number => plan.floor.reduce((y, [from, h]) => (z >= from ? h : y), plan.floor[0]![1]);
  b.mirrorX((c) => {
    for (const z of plan.poles ?? []) c.cylinder(0.017, H - 0.17 - floorAt(z), { x: 0.42, y: floorAt(z), z, segments: 6 });
    if (plan.poles?.length) c.tube([[0.42, rail, plan.poles[0]!], [0.42, rail, plan.poles[plan.poles.length - 1]!]], 0.015, { segments: 5 });
  });
  driverPlace(b, box, plan.driver, floorAt(plan.driver[2]));
}

/** Seat, desk with instruments and steering wheel of a bus or lorry around a hip point; `partition: false` leaves out the wall to the passengers. */
export function driverPlace(b: ModelBuilderApi, box: BoxBody, [x, y, z]: Vec3, floor: number, opts: { partition?: boolean; desk?: number } = {}): void {
  const half = box.shape.width / 2 - 0.1, H = box.shape.height;
  b.mat('fabric', '#2c2f36').ao(0.9).at(x, y, z, (c) => {
    c.at({ y: -0.12, z: -0.06 }, (d) => cushion(d, 0.5, 0.13, 0.5, 0.04));
    c.at({ z: 0.2, rx: 0.12 }, (d) => cushion(d, 0.5, 0.78, 0.12, 0.04));
    c.mat('black').box(0.3, y - floor - 0.12, 0.3, { y: floor - y });
  });
  // Desk: a curved shell around the driver.
  b.mat('plastic', '#2b2d30').ao(0.85).at(x, 0, z - 0.56, (c) => {
    slab(c, [[-0.5, floor], [0.02, floor], [0.06, y + 0.12], [0.1, y + 0.28], [-0.02, y + 0.42], [-0.3, y + 0.38], [-0.5, y + 0.3]], opts.desk ?? 1, 0.02);
    c.mat('iron-black').at({ y: y + 0.285, z: 0.052, rx: -0.68 }, (d) => d.box(0.42, 0.16, 0.012));
    c.at({ y: y + 0.365, z: 0.045, rx: Math.PI / 2 - 0.68 }, (d) => {
      for (const dx of [-0.12, 0, 0.12]) d.mat('glass-lit', '#dfe7ee').at({ x: dx }, (e) => e.lathe([[0.048, 0.013], [0.044, 0.016], [0.04, 0.013]], { segments: 14, caps: false }));
    });
    c.mat('led-green').box(0.05, 0.01, 0.01, { x: 0.3, y: y + 0.35, z: 0.03 }).mat('led-red').box(0.05, 0.01, 0.01, { x: 0.38, y: y + 0.35, z: 0.03 });
  });
  b.at({ x, y: y + 0.27, z: z - 0.36, rx: -1.05 }, (c) => c.node('steering', [0, 0, 0], (d) => {
    d.mat('black').ao(1).tube(Array.from({ length: 20 }, (_, i): Vec3 => [Math.cos((i / 10) * Math.PI) * 0.225, Math.sin((i / 10) * Math.PI) * 0.225, 0]), 0.0155, { segments: 6, closed: true });
    d.box(0.42, 0.045, 0.012, { y: -0.02, z: -0.006 }).box(0.045, 0.2, 0.012, { y: -0.22, z: -0.006 });
    pod(d, [{ at: -0.04, w: 0.11, h: 0.11 }, { at: 0.02, w: 0.09, h: 0.09 }], { segments: 10 });
  }));
  b.mat('black').ao(0.7).tube([[x, y - 0.1, z - 0.62], [x, y + 0.25, z - 0.38]], 0.035, { segments: 6 });
  if (opts.partition === false) return;
  b.mat('plastic', '#3a3d41').box(half + x + 0.42, 0.9, 0.03, { x: (x + 0.42 - half) / 2, y: floor, z: z + 0.42 });
  b.mat('glass', '#4a565c').box(half + x + 0.42, H - floor - 1.25, 0.012, { x: (x + 0.42 - half) / 2, y: floor + 0.92, z: z + 0.42 });
}

/** Seats of a bus for the vehicle definition: the driver and at most `limit` passengers. */
export function busSeats(box: BoxBody, plan: BusCabin, door: string, doorZ: number, limit = 24): SeatDef[] {
  const half = box.shape.width / 2, out: SeatDef[] = [{ id: 'driver', role: 'driver', position: plan.driver, entry: [half + 0.6, 0, doorZ], door, pose: 'sit-drive' }];
  plan.rows.forEach((row, r) => {
    const xs = [...(row.left ? [-half + 0.34] : []), ...(row.left === 2 ? [-half + 0.79] : []), ...(row.right ? [half - 0.34] : []), ...(row.right === 2 ? [half - 0.79] : [])];
    xs.forEach((x, i) => {
      if (!row.back && out.length <= limit) out.push({ id: `row${r + 1}.${i + 1}`, role: 'passenger', position: [x, row.floor + 0.43, row.z], entry: [half + 0.6, 0, doorZ], door, pose: 'sit-ride' });
    });
  });
  return out;
}

/** Amber LED sign on a wall at surface coordinates: route number and destination in capital letters. */
export function ledSign(b: ModelBuilderApi, box: BoxBody, [u, v]: Vec2, w: number, h: number, text: string, opts: { color?: string; lift?: number } = {}): void {
  if (b.lod === 2) return;
  onSurface(b, box.wall, u, v, (c) => {
    c.mat('black').ao(1).box(w, h, 0.02, { y: -h / 2, z: 0.004 });
    if (b.lod > 0) return;
    const tall = h * 0.62, wide = letteringWidth(text, tall, { spacing: 0.2 }), k = Math.min(1, (w * 0.94) / wide);
    c.mat(opts.color ?? 'led-amber').at({ y: -tall / 2, z: -0.0075, s: [k, 1, 1] }, (d) => lettering(d, text, tall, { spacing: 0.2, weight: 0.14 }));
  }, opts.lift ?? 0.004);
}

/** Folding bellows between two halves, centred on the origin, along z. */
export function bellows(b: ModelBuilderApi, width: number, height: number, length: number, y = 0.35): void {
  const n = b.lod === 0 ? 9 : b.lod === 1 ? 3 : 1, w = width / 2 - 0.06, r = 0.22;
  const ring = (k: number): Vec2[] => {
    const [x, top, low] = [w - k, height - 0.05 - k, y + k];
    return b.lod === 2 ? [[x, low], [x, top], [-x, top], [-x, low]] : [[x, low], [x, top - r], [x - r * 0.3, top - r * 0.3], [x - r, top], [-x + r, top], [-x + r * 0.3, top - r * 0.3], [-x, top - r], [-x, low]];
  };
  b.mat('rubber', '#2b2c2f').ao(0.75);
  const pos: number[] = [], idx: number[] = [], m = ring(0).length;
  for (let i = 0; i <= n * 2; i++) for (const [x, yy] of ring(i % 2 ? 0.07 : 0)) pos.push(x, yy, lerp(-length / 2, length / 2, i / (n * 2)));
  for (let i = 0; i < n * 2; i++) for (let k = 0; k < m; k++) {
    const [p, q] = [i * m + k, i * m + ((k + 1) % m)];
    idx.push(p, q, q + m, p, q + m, p + m);
  }
  b.mesh(pos, idx);
  // Passengers look at the folds from the inside.
  if (b.detail) b.mesh(pos, idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]!]!));
}

/** Large mirrors on curved arms at the front corners, hanging in front of the windscreen. */
export function busMirrors(b: ModelBuilderApi, box: BoxBody, y = box.shape.height - 0.35, drop = 0.5): void {
  if (b.lod === 2) return;
  const q = box.wall.at(...box.wall.nose(box.wall.plan.corner[0] + 0.05, y));
  b.mirrorX((c) => {
    c.mat('plastic', '#1b1c1e').tube([[q[0] - 0.06, q[1], q[2] + 0.02], [q[0] + 0.1, q[1] + 0.07, q[2] - 0.2], [q[0] + 0.2, q[1] - 0.02, q[2] - 0.27], [q[0] + 0.2, q[1] - 0.12, q[2] - 0.27]], 0.026, { segments: 6 });
    c.at(q[0] + 0.2, q[1] - drop, q[2] - 0.27, (d) => {
      pod(d, [{ at: -0.07, y: 0.18, w: 0.14, h: 0.28, n: 4 }, { at: -0.02, y: 0.18, w: 0.21, h: 0.4, n: 5 }, { at: 0.035, y: 0.18, w: 0.21, h: 0.4, n: 5 }], { segments: 14 });
      if (b.detail) d.mat('chrome').box(0.18, 0.24, 0.004, { y: 0.115, z: 0.036 }).box(0.18, 0.1, 0.004, { y: 0.0, z: 0.036 });
    });
  });
}

/** Air conditioning, battery or gas housing on the roof. */
export function roofUnit(b: ModelBuilderApi, box: BoxBody, z: number, length: number, width = 1.7, height = 0.24, tint = '#d5d8da'): void {
  if (b.lod === 2) return;
  const y = box.shape.height - 0.05;
  b.at(0, y, z, (c) => {
    c.mat('plastic', tint).ao(1).extrude(rect(width, length), height, { bevel: b.detail ? 0.06 : 0 });
    if (b.detail) c.mat('black').ring(2, length * 0.24, (d) => d.cylinder(0.24, 0.012, { y: height - 0.004, segments: 16 }), { start: 0 });
  });
}

const rect = (w: number, d: number): Vec2[] => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
