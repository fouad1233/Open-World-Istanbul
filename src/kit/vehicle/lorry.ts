/** Lorries: cab-over cab, frame with tanks and guards, tail bar. A load from `loads.ts` stands on the frame. */
import type { ColliderShape, ModelBuilderApi, SeatDef, Vec2, Vec3 } from '@contracts';
import { boxBody, BoxBody, type BoxShape } from './box.ts';
import { driverPlace } from './bus.ts';
import { carSeat } from './cabin.ts';
import { grille, grilleLoop, plateOn, type GrilleShape } from './face.ts';
import { pod } from './forms.ts';
import { headlamps, wrapLoop, type LampShape } from './lamps.ts';
import { numberPlate } from './lettering.ts';
import { wipersOn } from './details.ts';
import { axleWheels, type WheelLook } from './wheels.ts';

export interface LorryShape {
  length: number;
  width: number;
  /** z of the axles, front to back, and tyres per side on each. */
  axles: readonly number[];
  twin?: readonly number[];
  wheel: { radius: number; width: number };
  cab: { length: number; height: number; sill?: number };
  /** Top of the frame, where the load stands. */
  frame: number;
}

/** Surfaces and measures of a lorry. `shape` and `tyreX` fit `boxWheels`. */
export class Lorry {
  readonly shape: LorryShape;
  readonly cab: BoxBody;
  /** z of the middle of the cab. */
  readonly cabZ: number;
  readonly tyreX: number;

  constructor(s: LorryShape, cab: Partial<BoxShape> = {}) {
    this.shape = s;
    this.cabZ = -s.length / 2 + s.cab.length / 2;
    this.tyreX = s.width / 2 - 0.03;
    const sill = s.cab.sill ?? 0.42, H = s.cab.height;
    this.cab = new BoxBody({
      length: s.cab.length, width: s.width, height: H, sill, axles: [s.axles[0]! - this.cabZ], wheel: s.wheel, tuck: 0.03, archGap: 0.09,
      nose: [[sill, 0.09], [sill + 0.18, 0.01], [sill + 0.6, 0], [H * 0.52, 0.03], [H * 0.86, 0.2], [H, 0.32]], tail: [[sill, 0.02], [H, 0.02]],
      noseBow: 0.16, noseCorner: 0.26, tailBow: 0.01, tailCorner: 0.09, shoulder: [0.14, 0.3, 0.08], flank: [[0, 0.02], [0.1, 0], [0.45, 0], [1, 0.08]], ...cab,
    });
  }

  /** Free length behind the cab and the z of its middle. */
  get load(): { length: number; z: number } {
    const front = -this.shape.length / 2 + this.shape.cab.length + 0.08, back = this.shape.length / 2 - 0.02;
    return { length: back - front, z: (front + back) / 2 };
  }

  /** Hip point of the driver in the frame of the cab. */
  get hip(): Vec3 {
    const s = this.shape;
    return [-s.width / 2 + 0.66, s.cab.height - 1.22, s.cab.length / 2 - 0.62];
  }
}

export interface LorryCabLook {
  head: LampShape;
  grilles: readonly GrilleShape[];
  /** Lower part in another colour up to a height. */
  skirt?: readonly [material: string, tint: string | undefined, height: number];
  /** Lower edge of the windscreen as share of the cab height. */
  screen?: number;
  /** Wind deflector on the roof, metres high. */
  deflector?: number;
  visor?: boolean;
  plate: string;
  plateY?: number;
  seat?: string;
  mirrors?: string;
  /** More parts in the frame of the cab: badges, beacons, lettering. */
  extra?: (b: ModelBuilderApi, cab: BoxBody) => void;
}

/** Cab with doors `door.fl` and `door.fr`, steps, seats and desk. */
export function lorryCab(b: ModelBuilderApi, t: Lorry, look: LorryCabLook): void {
  const { cab, shape: s } = t, H = s.cab.height, L = s.cab.length, front = -L / 2, near = b.detail, low = H * (look.screen ?? 0.53);
  const floor = Math.max(s.wheel.radius * 2 + 0.1, H - 2.1), door: Vec2 = [front + 0.36, Math.min(L / 2 - 0.12, front + 1.42)];
  b.at({ z: t.cabZ }, (c) => {
    boxBody(c, cab, {
      doors: [{ name: 'door.f', z: door, y: [floor - 0.02, H - 0.22], side: 'both', glassFrom: low - 0.02 }],
      windows: near ? [] : [{ z: [door[0] + 0.06, door[1] - 0.06], y: [low - 0.02, H - 0.3] }],
      screens: [cab.screen('nose', s.width / 2 - 0.1, low, H - 0.3, 0.1, s.width / 2 - 0.2)],
      openings: near ? [wrapLoop(cab, 'nose', look.head.shape, look.head.round), ...look.grilles.map((g) => grilleLoop(cab, g))] : [],
      skirt: look.skirt, archTrim: ['black', 0.05], lining: '#8f8d86',
    });
    headlamps(c, cab, look.head);
    for (const g of look.grilles) grille(c, cab, g);
    plateOn(c, cab, 'nose', look.plateY ?? (s.cab.sill ?? 0.42) + 0.16, look.plate);
    wipersOn(c, cab.wall, low - 0.03, 0.62);
    mirrors(c, cab, H, look.mirrors ?? '#1b1c1e');
    if (look.deflector && b.lod < 2) {
      c.mat('paint').ao(1);
      pod(c, [{ at: front + 0.42, y: H, w: s.width * 0.5, h: 0.06, n: 4 }, { at: front + 0.8, y: H + look.deflector * 0.32, w: s.width * 0.74, h: look.deflector * 0.8, n: 4.5 }, { at: L / 2 - 0.05, y: H + look.deflector * 0.45, w: s.width * 0.82, h: look.deflector, n: 5 }], { segments: 14 });
    }
    if (look.visor && near) c.mat('plastic', '#17181a').at({ y: H - 0.3, z: front + 0.12, rx: 0.5 }, (d) => d.box(s.width * 0.8, 0.02, 0.2, { bevel: 0.006 }));
    if (near) {
      // Steps under the doors and floor of the cab.
      const n = Math.max(1, Math.round((floor - 0.5) / 0.35));
      c.mirrorX((d) => {
        for (let i = 0; i < n; i++) d.mat('metal-plate').box(0.18, 0.03, 0.3, { x: s.width / 2 - 0.12, y: 0.46 + (i * (floor - 0.46)) / n, z: front + 0.62 });
      });
      c.mat('rubber', '#3b3d40').ao(0.7).box(s.width - 0.22, 0.03, L - 0.55, { y: floor - 0.03, z: 0.2 });
      driverPlace(c, cab, t.hip, floor, { partition: false, desk: 0.84 });
      const [x, y, z] = t.hip;
      c.at(-x, y, z, (d) => carSeat(d.mat('fabric', look.seat ?? '#2f3237').ao(0.9), 'bucket'));
      c.mat('black').box(0.44, y - floor - 0.2, 0.44, { x: -x, y: floor, z });
      c.mat('plastic', '#2b2d30').ao(0.8).box(s.width / 2 - 0.12, 0.42, 0.34, { x: s.width / 4 - 0.19, y: y + 0.02, z: front + 0.52, bevel: 0.05 });
    }
    look.extra?.(c, cab);
  });
}

function mirrors(b: ModelBuilderApi, cab: BoxBody, H: number, tint: string): void {
  if (b.lod === 2) return;
  const z = -cab.shape.length / 2 + 0.3, x = cab.shape.width / 2;
  b.mirrorX((c) => {
    c.mat('black').ao(1).tube([[x - 0.08, H - 0.34, z + 0.04], [x + 0.16, H - 0.36, z - 0.06], [x + 0.16, H - 1.12, z - 0.06], [x - 0.04, H - 1.16, z + 0.02]], 0.013, { segments: 5 });
    c.mat('plastic', tint).at(x + 0.17, H - 0.72, z - 0.05, (d) => {
      pod(d, [{ at: -0.06, w: 0.14, h: 0.44, n: 5 }, { at: -0.02, w: 0.21, h: 0.56, n: 6 }, { at: 0.025, w: 0.21, h: 0.56, n: 6 }], { segments: 12 });
      if (b.detail) d.mat('chrome').box(0.18, 0.34, 0.004, { y: -0.1, z: 0.026 }).box(0.18, 0.12, 0.004, { y: -0.25, z: 0.026 });
    });
  });
}

export interface ChassisLook {
  wheels: WheelLook;
  /** Colour of the frame. */
  tint?: string;
  plate: string;
  tank?: string;
  /** Rails between the axles that keep cyclists out. */
  guards?: boolean;
}

/** Ladder frame with fuel tank, air tanks, side guards, mudguards, tail bar and all wheels. */
export function chassis(b: ModelBuilderApi, t: Lorry, look: ChassisLook): void {
  const { shape: s } = t, { axles, wheel } = s, back = s.length / 2, front = -back, tint = look.tint ?? '#23262a', R = wheel.radius;
  axleWheels(b, t, look.wheels);
  b.mat('metal-painted', tint).ao(0.7).mirrorX((c) => c.box(0.07, 0.24, s.length - 0.5, { x: 0.4, y: s.frame - 0.24, z: 0.2 }));
  if (b.lod === 2) return;
  for (let z = front + s.cab.length; z < back; z += 1.1) b.box(0.8, 0.12, 0.08, { y: s.frame - 0.2, z });
  for (const z of axles) b.mat('iron-black').box(s.width - 0.7, 0.13, 0.15, { y: R - 0.065, z });
  const first = axles[0]! + R + 0.25, second = axles[1]! - R - 0.2, len = second - first, mid = (first + second) / 2, half = s.width / 2;
  if (len > 0.7) {
    b.mat('steel', look.tank).ao(0.9).at({ x: -half + 0.36, y: s.frame - 0.42, z: first + Math.min(0.55, len * 0.24) }, (c) => {
      const l = Math.min(1.1, len * 0.45);
      pod(c, [{ at: -l / 2, w: 0.5, h: 0.5, n: 4 }, { at: l / 2, w: 0.5, h: 0.5, n: 4 }], { segments: 14 });
      if (b.detail) c.mat('black').box(0.52, 0.52, 0.04, { y: -0.26, z: -l * 0.28 }).box(0.52, 0.52, 0.04, { y: -0.26, z: l * 0.28 }).cylinder(0.05, 0.04, { x: -0.12, y: 0.24 });
    });
    b.mat('plastic', '#2b2d30').box(0.48, 0.4, 0.55, { x: half - 0.36, y: s.frame - 0.62, z: first + 0.3, bevel: b.detail ? 0.03 : 0 });
    if (b.detail) b.mat('iron-black').at({ x: half - 0.32, y: s.frame - 0.4, z: first + 1.05, rx: Math.PI / 2 }, (c) => c.cylinder(0.14, 0.7, { y: -0.35, segments: 12 }));
    if (look.guards !== false) b.mat('steel').mirrorX((c) => {
      for (const y of [0.52, 0.8]) c.box(0.03, 0.1, len - 0.1, { x: half - 0.05, y, z: mid });
      if (b.detail) for (const z of [mid - len * 0.4, mid, mid + len * 0.4]) c.box(0.03, 0.5, 0.05, { x: half - 0.08, y: 0.48, z });
    });
  }
  // Mudguards over the axles behind the cab.
  b.mirrorX((c) => {
    for (const z of axles.slice(1)) {
      const w = wheel.width * (s.twin?.[axles.indexOf(z)] ?? 1) + 0.06, x = t.tyreX - w / 2 + 0.03, r = R + 0.07, n = b.detail ? 8 : 4, pos: number[] = [], idx: number[] = [];
      for (let i = 0; i <= n; i++) {
        const a = 0.35 + (i / n) * (Math.PI - 0.7);
        pos.push(x - w / 2, Math.min(s.frame - 0.03, R + Math.sin(a) * r), z - Math.cos(a) * r, x + w / 2, Math.min(s.frame - 0.03, R + Math.sin(a) * r), z - Math.cos(a) * r);
      }
      for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 3, i * 2 + 1, i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
      c.mat('black').ao(0.8).mesh(pos, idx);
    }
    const last = axles[axles.length - 1]!;
    if (b.detail) c.mat('rubber', '#1e1f21').box(0.42, 0.42, 0.012, { x: t.tyreX - 0.24, y: 0.22, z: Math.min(back - 0.16, last + R + 0.12) });
  });
  tailBar(b, s.width, s.frame - 0.32, back - 0.06, look.plate);
}

/** Bar across the tail with the lamps, bumper beam and number plate; looks to +z. */
export function tailBar(b: ModelBuilderApi, width: number, y: number, z: number, plate: string | null): void {
  const half = width / 2;
  b.mat('iron-black').ao(0.9).box(width - 0.1, 0.1, 0.06, { y, z: z - 0.02 }).box(width - 0.2, 0.12, 0.09, { y: 0.42, z: z - 0.03 });
  b.mirrorX((c) => {
    c.mat('taillight', '#c4150e').ao(1).box(0.16, 0.12, 0.05, { x: half - 0.38, y: y - 0.01, z: z + 0.02 });
    c.mat('indicator', '#d9812a').box(0.11, 0.12, 0.05, { x: half - 0.24, y: y - 0.01, z: z + 0.02 });
    c.mat('headlight', '#e8e8e4').box(0.09, 0.12, 0.05, { x: half - 0.51, y: y - 0.01, z: z + 0.02 });
    if (b.detail) c.mat('iron-black').box(0.06, y - 0.42, 0.05, { x: half - 0.75, y: 0.42, z: z - 0.03 });
  });
  if (plate && b.lod < 2) b.at({ y: y - 0.02, z: z + 0.022, ry: Math.PI }, (c) => {
    c.mat('plastic', '#1c1d1f').box(0.55, 0.14, 0.012, { y: -0.01, z: 0.004 });
    numberPlate(c, plate);
  });
}

/** Driver and co-driver of a lorry. */
export function lorrySeats(t: Lorry): SeatDef[] {
  const [x, y, z] = t.hip, at = z + t.cabZ, out = t.shape.width / 2 + 0.55;
  return [
    { id: 'driver', role: 'driver', position: [x, y, at], entry: [-out, 0, at - 0.2], door: 'door.fl', pose: 'sit-drive' },
    { id: 'front', role: 'passenger', position: [-x, y, at], entry: [out, 0, at - 0.2], door: 'door.fr', pose: 'sit-ride' },
  ];
}

/** Boxes around cab, load and frame. `loadTop` = highest point of the load. */
export function lorryColliders(t: Lorry, loadTop: number): ColliderShape[] {
  const { shape: s, cabZ, load } = t, half = s.width / 2, low = 0.42;
  const box = (y0: number, y1: number, z: number, length: number): ColliderShape => ({ shape: 'box', center: [0, (y0 + y1) / 2, z], halfExtents: [half - 0.02, (y1 - y0) / 2, length / 2] });
  return [box(low, s.cab.height - 0.05, cabZ, s.cab.length), box(low, s.frame, load.z, load.length), box(s.frame, loadTop, load.z, load.length)];
}
