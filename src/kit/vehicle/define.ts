/** The data side of a vehicle: wheels, seats, hull and sensible physics worked out from its drawing. */
import type { CarPhysics, ColliderShape, ModelBuilderApi, SeatDef, Vec2, Vec3, VehicleClass, VehicleDef, VehicleManifest, VehicleSound, WheelDef } from '@contracts';
import { bikeSeats, bikeWheels, type BikeFrame } from './bikes.ts';
import type { BoxBody } from './box.ts';
import { carSeats } from './cabin.ts';
import { car, carBody, specCabin, type CarSpec } from './car.ts';
import { lerp } from './curve.ts';
import type { CarBody, CarShape } from './shape.ts';
import { axleName, WHEEL_NODES, wheelX, type Axled } from './wheels.ts';

export type Drive = 'front' | 'rear' | 'all';

/** Typical values of a class: kilograms per cubic metre of its bounding box, kilowatts per tonne, km/h, red line, grip, and springs in hertz. */
interface ClassFigures {
  density: number;
  power: number;
  speed: number;
  redline: number;
  grip: number;
  drift: number;
  hz: number;
  travel: number;
  gears: readonly number[];
  downforce?: number;
  /** Height of the centre of mass as share of the height. */
  centre?: number;
}

const FIVE = [3.6, 2.05, 1.38, 1.02, 0.82], SIX = [3.8, 2.2, 1.5, 1.14, 0.92, 0.76], SPORT = [3.1, 2.1, 1.58, 1.26, 1.04, 0.86, 0.7], HEAVY = [6.8, 4.1, 2.6, 1.7, 1.2, 0.9];
const family: ClassFigures = { density: 107, power: 62, speed: 185, redline: 6200, grip: 0.95, drift: 0.2, hz: 1.35, travel: 0.17, gears: FIVE };
const van: ClassFigures = { density: 78, power: 40, speed: 155, redline: 4300, grip: 0.85, drift: 0.12, hz: 1.45, travel: 0.18, gears: SIX, centre: 0.32 };
const lorry: ClassFigures = { density: 110, power: 17, speed: 95, redline: 2400, grip: 0.8, drift: 0.05, hz: 1.35, travel: 0.2, gears: HEAVY, centre: 0.34 };
const FIGURES: Partial<Record<VehicleClass, ClassFigures>> = {
  sedan: family, taxi: { ...family, power: 58, speed: 180 }, hatchback: { ...family, density: 108, power: 60, speed: 175 }, wagon: { ...family, density: 112 },
  suv: { ...family, density: 112, power: 68, speed: 195, grip: 0.92, hz: 1.3, travel: 0.22, gears: SIX, centre: 0.38 },
  coupe: { ...family, density: 132, power: 120, speed: 245, redline: 7000, grip: 1.1, drift: 0.35, hz: 1.7, travel: 0.13, gears: SIX },
  cabrio: { ...family, density: 130, power: 95, speed: 220, redline: 6800, grip: 1.05, drift: 0.3, hz: 1.6, travel: 0.14, gears: SIX },
  classic: { ...family, density: 96, power: 48, speed: 150, redline: 5600, grip: 0.82, drift: 0.4, hz: 1.2, travel: 0.19, gears: [3.5, 2.0, 1.35, 1] },
  sports: { ...family, density: 135, power: 190, speed: 290, redline: 7800, grip: 1.25, drift: 0.35, hz: 2, travel: 0.11, gears: SPORT, downforce: 350, centre: 0.36 },
  super: { ...family, density: 140, power: 330, speed: 335, redline: 8500, grip: 1.4, drift: 0.28, hz: 2.3, travel: 0.09, gears: SPORT, downforce: 900, centre: 0.36 },
  race: { ...family, density: 90, power: 420, speed: 330, redline: 9000, grip: 1.6, drift: 0.2, hz: 3.2, travel: 0.07, gears: SPORT, downforce: 3200, centre: 0.32 },
  rally: { ...family, density: 112, power: 200, speed: 215, redline: 7500, grip: 1.15, drift: 0.55, hz: 1.7, travel: 0.24, gears: SPORT, downforce: 500 },
  pickup: { ...family, density: 108, power: 60, speed: 175, redline: 4400, grip: 0.88, hz: 1.35, travel: 0.23, gears: SIX, centre: 0.38 },
  offroad: { ...family, density: 100, power: 62, speed: 160, redline: 5200, grip: 0.9, hz: 1.2, travel: 0.28, gears: SIX, centre: 0.38 },
  police: { ...family, power: 85, speed: 215, grip: 1.05, gears: SIX }, van, minibus: van, emergency: { ...van, power: 48 }, service: { ...van, density: 90 },
  truck: lorry, bus: { ...lorry, density: 118, power: 19, speed: 85, gears: [3.4, 1.9, 1.4, 1, 0.75], centre: 0.3 },
};

/** Physics of a four-wheeler from its class and size. Everything can be overridden. */
export function carPhysics(kind: VehicleClass, size: { length: number; width: number; height: number; wheelbaseMid?: number }, change: Partial<CarPhysics> = {}): CarPhysics {
  const f = FIGURES[kind] ?? family, { length, width, height } = size;
  const mass = change.mass ?? Math.round((length * width * height * f.density) / 10) * 10;
  return {
    type: 'car', mass, power: Math.round((mass / 1000) * f.power), topSpeedKmh: f.speed, gears: f.gears, redlineRpm: f.redline,
    brakeForce: Math.round(mass * 9.81 * f.grip * 1.05), maxSteerDeg: length > 7 ? 46 : length > 5 ? 38 : 35, grip: f.grip, drift: f.drift,
    suspension: { hz: f.hz, damping: f.grip > 1.2 ? 0.55 : 0.38, travel: f.travel }, downforce: f.downforce ?? 0,
    centreOfMass: [0, height * (f.centre ?? 0.35), (size.wheelbaseMid ?? 0) - length * 0.015], ...change,
  };
}

/** The four wheels of a car body with the node names of `wheels()`. */
export function carWheels(s: CarShape, drive: Drive = 'front'): WheelDef[] {
  return WHEEL_NODES.map((node, i) => {
    const axle = i < 2 ? 0 : 1, size = axle === 0 ? s.wheel : (s.rearWheel ?? s.wheel);
    return {
      node, position: [(i % 2 ? 1 : -1) * wheelX(s, axle), size.radius, axle === 0 ? s.frontAxle : s.rearAxle], radius: size.radius, width: size.width,
      steer: axle === 0, drive: drive === 'all' || (drive === 'front') === (axle === 0), handbrake: axle === 1,
    };
  });
}

/** Two convex hulls, lower body and glasshouse, cut above the kerb height so that wheels and not the hull climb it. */
export function carColliders(c: CarBody): ColliderShape[] {
  const { wall, glass, shape: s } = c, S = wall.plan.length, G = glass.plan.length, low = 0.28;
  const ring = (n: number, at: (t: number) => Vec3): Vec3[] => Array.from({ length: n }, (_, i) => at(i / (n - 1)));
  const lower = [...ring(9, (t) => wall.at(S * t, wall.vRim)), ...ring(9, (t) => wall.at(S * t, wall.vEdge * 0.5)), ...ring(9, (t) => {
    const [x, y, z] = wall.at(S * t, wall.vEdge * 0.12);
    return [x, Math.max(low, y), z];
  }), ...[-0.3, 0, 0.3].map((t): Vec3 => [0, c.deck.height(0, t * s.length), t * s.length])];
  const upper = [...ring(6, (t) => glass.at(G * t, 0.02)), ...ring(6, (t) => glass.rim(G * t)), [0, c.roof.height(0, lerp(s.cabin.header, s.cabin.roofEnd, 0.4)), lerp(s.cabin.header, s.cabin.roofEnd, 0.4)] as Vec3];
  return [hull(lower), hull(upper)];
}

/** Hull of a half set of points and their mirror images. */
export function hull(half: readonly Vec3[]): ColliderShape {
  return { shape: 'hull', points: Float32Array.from(half.flatMap(([x, y, z]) => (Math.abs(x) < 1e-3 ? [0, y, z] : [x, y, z, -x, y, z]))) };
}

/** Wheels of a box body, front to back: `wheel.fl`, `wheel.fr`, then `wheel.<n>l`, `wheel.<n>r`; the last axle is `wheel.rl`, `wheel.rr`. */
export function boxWheels(box: Axled, opts: { steer?: readonly number[]; drive?: readonly number[] } = {}): WheelDef[] {
  const { axles, wheel, twin } = box.shape, last = axles.length - 1, steer = opts.steer ?? [0], drive = opts.drive ?? [last];
  return axles.flatMap((z, i) => (['l', 'r'] as const).map((side): WheelDef => ({
    node: `wheel.${axleName(i, axles.length)}${side}`, position: [(side === 'l' ? -1 : 1) * (box.tyreX - (wheel.width * (twin?.[i] ?? 1)) / 2), wheel.radius, z], radius: wheel.radius,
    width: wheel.width * (twin?.[i] ?? 1), steer: steer.includes(i), drive: drive.includes(i), handbrake: i > 0,
  })));
}

/** One hull along the wall of a box body, open below the kerb height. */
export function boxColliders(box: BoxBody): ColliderShape[] {
  const { wall, roof, shape: s } = box, S = wall.plan.length, low = Math.max(0.28, s.sill);
  const ring = (f: number): Vec3[] => Array.from({ length: 8 }, (_, i) => {
    const q = wall.at((S * i) / 7, wall.vEdge * f);
    return [q[0], Math.max(low, q[1]), q[2]];
  });
  return [hull([...ring(0), ...ring(0.45), ...ring(1), [0, roof.height(0, 0), -s.length * 0.4], [0, roof.height(0, 0), s.length * 0.4]])];
}

export interface CarDefOptions {
  drive?: Drive;
  physics?: Partial<CarPhysics>;
  sound: VehicleSound;
  /** Seats when they are not those of the cabin. */
  seats?: readonly SeatDef[];
  /** Other descriptions for liveries: `(livery) => spec`. */
  livery?: (livery: string | undefined, seed: number) => CarSpec;
  /** Number plate for a seed; default = random. */
  plateOf?: (seed: number) => string;
}

/** Complete definition of a car from its manifest and its description. `manifest` is the imported `vehicle.json`. */
export function carDef(manifest: object, spec: CarSpec, opts: CarDefOptions): VehicleDef {
  const m = manifest as VehicleManifest, body = carBody(spec.shape), s = spec.shape;
  let colliders: ColliderShape[] | undefined;
  return {
    ...m,
    physics: carPhysics(m.class, { ...m.dimensions, wheelbaseMid: (s.frontAxle + s.rearAxle) / 2 }, opts.physics),
    wheels: carWheels(s, opts.drive),
    seats: opts.seats ?? carSeats(body, specCabin(spec), spec.doors === 1 ? 1 : 2),
    sound: opts.sound,
    get colliders() {
      return (colliders ??= carColliders(body));
    },
    build(b, o) {
      car(b, opts.livery?.(o.livery, o.seed) ?? spec, opts.plateOf ? { plate: opts.plateOf(o.seed) } : {});
    },
  };
}

/** Physics of a two-wheeler. `mass` in kilograms with its rider, `power` in kilowatts (0.25 = legs). */
export function bikePhysics(kind: VehicleClass, mass: number, power: number, topSpeedKmh: number, change: Partial<CarPhysics> = {}): CarPhysics {
  const pedal = kind === 'bicycle', motor = kind === 'motorcycle';
  return {
    type: pedal ? 'bicycle' : 'bike', mass, power, topSpeedKmh, gears: motor ? [2.6, 1.9, 1.5, 1.25, 1.1, 1] : [1], redlineRpm: pedal ? 120 : motor ? 10500 : 8500,
    brakeForce: Math.round(mass * 9.81 * (pedal ? 0.65 : 1.05)), maxSteerDeg: pedal ? 42 : 36, grip: motor ? 1.12 : pedal ? 0.8 : 0.95, drift: 0.2,
    suspension: { hz: pedal ? 3 : 2, damping: 0.52, travel: pedal ? 0.06 : 0.14 }, downforce: 0, centreOfMass: [0, pedal ? 0.85 : 0.6, 0.06], ...change,
  };
}

export interface BikeDefOptions {
  /** Kilograms with rider, kilowatts, km/h. */
  mass: number;
  power: number;
  speed: number;
  physics?: Partial<CarPhysics>;
  sound: VehicleSound;
  /** `[y, z]` of the seat surface; `pose` for riders who stand. */
  seat: Vec2;
  pillion?: Vec2;
  pose?: SeatDef['pose'];
  drive?: 'front' | 'rear';
  build: (b: ModelBuilderApi, livery: string | undefined, seed: number) => void;
}

/** Complete definition of a two-wheeler from its manifest, its geometry and its drawing. */
export function bikeDef(manifest: object, frame: BikeFrame, opts: BikeDefOptions): VehicleDef {
  const m = manifest as VehicleManifest, seats = bikeSeats(opts.seat, opts.pillion);
  return {
    ...m,
    physics: bikePhysics(m.class, opts.mass, opts.power, opts.speed, opts.physics),
    wheels: bikeWheels(frame, opts.drive),
    seats: opts.pose ? seats.map((s) => ({ ...s, pose: opts.pose! })) : seats,
    sound: opts.sound,
    build: (b, o) => opts.build(b, o.livery, o.seed),
  };
}
