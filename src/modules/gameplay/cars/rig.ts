/** Test track for Node: a real Rapier world, one car, pedals. Used by the tests of this folder only. */
import RAPIER from '@dimforge/rapier3d-compat';
import type { CarPhysics, SurfaceType, Vehicle, VehicleClass, VehicleControls, VehicleDef, VehicleKind, VehicleSound, WheelDef } from '@contracts';
import { controllerFor } from './factory.ts';
import type { Conditions, WheeledController } from './controller.ts';
import { inertiaOf } from './spec.ts';

export const DT = 1 / 60;

interface Sample {
  kind?: VehicleKind;
  class: VehicleClass;
  engine: VehicleSound['engine'];
  size: [length: number, width: number, height: number];
  physics: Partial<CarPhysics> & Pick<CarPhysics, 'mass' | 'power' | 'topSpeedKmh' | 'gears' | 'redlineRpm' | 'brakeForce'>;
  /** Front axle z, rear axle z, half track, radius. */
  axles: [front: number, rear: number, half: number, radius: number];
  drive: 'front' | 'rear' | 'all';
}

export function sampleDef(id: string, s: Sample): VehicleDef {
  const [front, rear, half, radius] = s.axles, sides = half ? [-half, half] : [0];
  const wheels = [front, rear].flatMap((z, axle) => sides.map((x): WheelDef => ({
    node: `wheel.${axle}.${x < 0 ? 'l' : 'r'}`, position: [x, radius, z], radius, width: 0.2, steer: axle === 0, handbrake: axle === 1,
    drive: s.drive === 'all' || (s.drive === 'front') === (axle === 0),
  })));
  const [length, width, height] = s.size;
  const kind = s.kind ?? 'car';
  return {
    id, make: 'Test', model: id, kind, class: s.class, description: { tr: '', en: '' }, price: 0, traffic: 0, colors: ['#fff'],
    dimensions: { length, width, height }, wheels, seats: [], sound: { engine: s.engine, horn: 'car' }, build: () => {},
    physics: {
      type: kind as CarPhysics['type'], maxSteerDeg: 35, grip: 0.95, drift: 0.3, suspension: { hz: 1.5, damping: 0.45, travel: 0.2 }, downforce: 0,
      centreOfMass: [0, 0.5, 0], ...s.physics,
    },
  };
}

export const SAMPLES = {
  taxi: sampleDef('taxi', {
    class: 'taxi', engine: 'i4', size: [4.45, 1.78, 1.46], axles: [-1.33, 1.3, 0.75, 0.31], drive: 'front',
    physics: { mass: 1320, power: 72, topSpeedKmh: 178, gears: [3.6, 2.0, 1.35, 1.0, 0.8], redlineRpm: 6200, brakeForce: 13500, centreOfMass: [0, 0.52, -0.12] },
  }),
  super: sampleDef('super', {
    class: 'super', engine: 'v8', size: [4.55, 1.96, 1.2], axles: [-1.32, 1.33, 0.82, 0.34], drive: 'rear',
    physics: {
      mass: 1430, power: 480, topSpeedKmh: 335, gears: [3.1, 2.2, 1.65, 1.29, 1.04, 0.85, 0.7], redlineRpm: 8500, brakeForce: 24000, grip: 1.45, drift: 0.25,
      suspension: { hz: 2.4, damping: 0.6, travel: 0.13 }, downforce: 900, centreOfMass: [0, 0.4, 0.2],
    },
  }),
  bus: sampleDef('bus', {
    class: 'bus', engine: 'bus', size: [12, 2.55, 3.1], axles: [-3.1, 2.8, 1.05, 0.48], drive: 'rear',
    physics: {
      mass: 11800, power: 190, topSpeedKmh: 95, gears: [5.5, 3.2, 2.0, 1.4, 1.0], redlineRpm: 2600, brakeForce: 82000, grip: 0.8, drift: 0.15, maxSteerDeg: 45,
      suspension: { hz: 1.2, damping: 0.5, travel: 0.22 }, centreOfMass: [0, 1.05, 0.7],
    },
  }),
  scooter: sampleDef('scooter', {
    kind: 'bike', class: 'scooter', engine: 'scooter', size: [1.9, 0.7, 1.15], axles: [-0.66, 0.66, 0, 0.23], drive: 'rear',
    physics: { mass: 190, power: 8.5, topSpeedKmh: 95, gears: [1], redlineRpm: 9000, brakeForce: 1900, grip: 0.95, suspension: { hz: 1.9, damping: 0.5, travel: 0.14 }, centreOfMass: [0, 0.6, 0.1] },
  }),
  moto: sampleDef('moto', {
    kind: 'bike', class: 'motorcycle', engine: 'moto', size: [2.1, 0.75, 1.15], axles: [-0.72, 0.7, 0, 0.31], drive: 'rear',
    physics: {
      mass: 265, power: 92, topSpeedKmh: 255, gears: [2.6, 1.9, 1.5, 1.25, 1.1, 1.0], redlineRpm: 11500, brakeForce: 3400, grip: 1.2,
      suspension: { hz: 2.1, damping: 0.55, travel: 0.15 }, centreOfMass: [0, 0.6, 0],
    },
  }),
  bicycle: sampleDef('bicycle', {
    kind: 'bicycle', class: 'bicycle', engine: 'none', size: [1.75, 0.55, 1.1], axles: [-0.52, 0.52, 0, 0.34], drive: 'rear',
    physics: { mass: 88, power: 0.35, topSpeedKmh: 34, gears: [1], redlineRpm: 120, brakeForce: 520, grip: 0.8, suspension: { hz: 3, damping: 0.6, travel: 0.06 }, centreOfMass: [0, 0.85, 0.08] },
  }),
  dozer: sampleDef('dozer', {
    kind: 'tracked', class: 'service', engine: 'diesel', size: [4.6, 2.5, 2.9], axles: [-1.3, 1.3, 0.95, 0.4], drive: 'all',
    physics: { mass: 9500, power: 110, topSpeedKmh: 28, gears: [3, 1.8, 1], redlineRpm: 2400, brakeForce: 70000, grip: 0.9, suspension: { hz: 2, damping: 0.7, travel: 0.12 }, centreOfMass: [0, 0.8, 0] },
  }),
} as const;

export function track(opts: { slopePercent?: number; walls?: (world: RAPIER.World) => void } = {}): RAPIER.World {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), angle = Math.atan((opts.slopePercent ?? 0) / 100);
  // Climbs towards -Z, the way the cars look.
  const d = RAPIER.ColliderDesc.cuboid(6000, 1, 6000).setFriction(0.8).setRotation({ x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) });
  d.setTranslation(0, -Math.cos(angle), -Math.sin(angle));
  world.createCollider(d);
  opts.walls?.(world);
  world.timestep = DT;
  world.step();
  return world;
}

export function box(world: RAPIER.World, half: [number, number, number], at: [number, number, number]): void {
  world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...at).setFriction(0.8));
}

export interface Run {
  vehicle: Vehicle & { controls: VehicleControls };
  body: RAPIER.RigidBody;
  car: WheeledController;
  time: number;
  /** Metres per second over ground. */
  readonly v: number;
  readonly y: number;
  readonly z: number;
  readonly x: number;
  /** y of the up axis: 1 = upright. */
  readonly upright: number;
  readonly yaw: number;
  step(seconds: number, each?: (run: Run) => boolean | void): Run;
}

/** Like the hull of the `vehicles` module: the ends of the underside rise, so that it can climb. */
function tub({ dimensions: { length, width, height }, wheels }: VehicleDef): Float32Array {
  const low = Math.min(0.28, height * 0.25), x = (width / 2) * (wheels.length < 3 ? 0.35 : 0.97), zs = wheels.map((w) => w.position[2]), r = wheels[0]!.radius;
  const points: number[] = [];
  for (const side of [-x, x]) for (const [y, z] of [[low, Math.min(...zs) - r], [low, Math.max(...zs) + r], [low + 0.3, -length / 2], [low + 0.3, length / 2], [height, -length / 2], [height, length / 2]] as const) points.push(side, y, z);
  return Float32Array.from(points);
}

export function drive(
  def: VehicleDef, world: RAPIER.World,
  opts: { speed?: number; y?: number; slopePercent?: number; surface?: SurfaceType; wetness?: number; dt?: number } = {},
): Run {
  const p = def.physics as CarPhysics, dt = opts.dt ?? DT, angle = Math.atan((opts.slopePercent ?? 0) / 100);
  const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(0, opts.y ?? 0, 0).setLinvel(0, 0, -(opts.speed ?? 0));
  desc.setRotation({ x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) });
  desc.setAdditionalMassProperties(p.mass, { x: p.centreOfMass[0], y: p.centreOfMass[1], z: p.centreOfMass[2] }, inertiaOf(p.mass, def.dimensions), { x: 0, y: 0, z: 0, w: 1 });
  const body = world.createRigidBody(desc);
  const hulls = def.colliders?.flatMap((c) => (c.shape === 'hull' ? [Float32Array.from(c.points)] : [])) ?? [];
  for (const points of hulls.length ? hulls : [tub(def)]) world.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setDensity(0).setFriction(0.3), body);
  world.timestep = dt;
  const controls: VehicleControls = { throttle: 0, brake: 0, steer: 0, handbrake: 0, pitch: 0, roll: 0, yaw: 0, collective: 0, boost: 0, horn: false };
  const vehicle = { def, body, controls, engineOn: true, driver: { kind: 'player' }, mode: 'dynamic', id: 1 } as unknown as Run['vehicle'];
  const conditions: Conditions = {
    world, rapier: RAPIER, surface: () => opts.surface ?? 'asphalt', groupsOf: () => 0xffffffff, wetness: opts.wetness ?? 0, snow: 0, fine: () => true,
  };
  const car = controllerFor(vehicle, conditions);
  return {
    vehicle, body, car, time: 0,
    get v() {
      const u = body.linvel();
      return Math.hypot(u.x, u.y, u.z);
    },
    get x() { return body.translation().x; },
    get y() { return body.translation().y; },
    get z() { return body.translation().z; },
    get upright() {
      const q = body.rotation();
      return 1 - 2 * (q.x * q.x + q.z * q.z);
    },
    get yaw() {
      const q = body.rotation();
      return Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
    },
    step(seconds, each) {
      for (let i = 0; i < Math.round(seconds / dt); i++) {
        car.fixedUpdate(dt);
        world.step();
        this.time += dt;
        if (each?.(this) === false) break;
      }
      return this;
    },
  };
}
