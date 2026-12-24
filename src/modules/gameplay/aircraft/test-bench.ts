/** Fake world for the tests: a runway in one Rapier world, wind, water and aircraft without a model. */
import RAPIER from '@dimforge/rapier3d-compat';
import type { ColliderShape, EntityRef, HelicopterPhysics, PlanePhysics, Point3, Vehicle, VehicleController, VehicleDef, WheelDef } from '@contracts';
import type { Sky } from './sky.ts';

const wheel = (x: number, z: number, steer: boolean): WheelDef => ({ node: 'wheel', position: [x, 0.23, z], radius: 0.23, width: 0.15, steer, drive: false, handbrake: false });

/** Four-seat trainer of the usual kind: 1100 kg, 120 kW, high wing. */
export const TRAINER: PlanePhysics = { type: 'plane', mass: 1100, thrust: 3000, wingArea: 16.2, wingSpan: 11, stallSpeedKmh: 92, topSpeedKmh: 226, pitchRate: 0.9, rollRate: 1.3, yawRate: 0.5, floats: false };
export const TRAINER_DEF = {
  id: 'trainer', kind: 'plane', class: 'propeller', physics: TRAINER, dimensions: { length: 8.3, width: 11, height: 2.7 },
  wheels: [wheel(0, -1.2, true), wheel(-1.25, 0.45, false), wheel(1.25, 0.45, false)],
  colliders: [{ shape: 'box', center: [0, 1.25, 0.3], halfExtents: [0.6, 0.65, 3.7] }, { shape: 'box', center: [0, 2.1, -0.2], halfExtents: [5.4, 0.12, 0.7] }],
} as unknown as VehicleDef;
/** The same machine on two main wheels in front and a small one under the tail, as before the war. */
export const TAIL_WHEEL_DEF = { ...TRAINER_DEF, id: 'tail-wheel', wheels: [wheel(0, 3.6, true), wheel(-1.25, -0.75, false), wheel(1.25, -0.75, false)] } as unknown as VehicleDef;
export const SEAPLANE_DEF = {
  ...TRAINER_DEF, id: 'seaplane', class: 'seaplane', wheels: [], physics: { ...TRAINER, mass: 1350, thrust: 4200, stallSpeedKmh: 95, topSpeedKmh: 230, floats: true },
  colliders: [{ shape: 'box', center: [0, 1.9, 0.3], halfExtents: [0.6, 0.65, 3.7] }, { shape: 'box', center: [-1.3, 0.1, 0], halfExtents: [0.3, 0.35, 3] }, { shape: 'box', center: [1.3, 0.1, 0], halfExtents: [0.3, 0.35, 3] }],
} as unknown as VehicleDef;
export const JET_DEF = {
  id: 'jet', kind: 'plane', class: 'jet', tags: ['retractable'], dimensions: { length: 15, width: 13.5, height: 4.2 }, wheels: [],
  physics: { type: 'plane', mass: 6500, thrust: 26000, wingArea: 25, wingSpan: 13.5, stallSpeedKmh: 175, topSpeedKmh: 760, pitchRate: 0.6, rollRate: 1.6, yawRate: 0.3, floats: false } satisfies PlanePhysics,
  colliders: [{ shape: 'box', center: [0, 2, 0], halfExtents: [0.9, 0.9, 7] }],
} as unknown as VehicleDef;
export const HELICOPTER: HelicopterPhysics = { type: 'helicopter', mass: 1900, lift: 1.45, topSpeedKmh: 240, agility: 1 };
export const HELICOPTER_DEF = {
  id: 'heli', kind: 'helicopter', class: 'helicopter', physics: HELICOPTER, dimensions: { length: 10.5, width: 2.4, height: 3.2 }, wheels: [],
  colliders: [{ shape: 'box', center: [0, 1.3, -0.5], halfExtents: [0.8, 0.8, 1.7] }, { shape: 'box', center: [-1, 0.06, -0.3], halfExtents: [0.06, 0.06, 1.4] }, { shape: 'box', center: [1, 0.06, -0.3], halfExtents: [0.06, 0.06, 1.4] }],
} as unknown as VehicleDef;

export class TestSky implements Sky {
  readonly wind = { x: 0, y: 0, z: 0 };
  readonly normal = { x: 0, y: 1, z: 0 };
  sea = false;
  readonly #world: RAPIER.World;

  constructor(world: RAPIER.World) {
    this.#world = world;
  }

  ray(from: Point3, direction: Point3, reach: number, self: RAPIER.RigidBody): number {
    const hit = this.#world.castRayAndGetNormal(new RAPIER.Ray(from, direction), reach, true, undefined, undefined, undefined, self);
    if (!hit) return Infinity;
    Object.assign(this.normal, hit.normal);
    return hit.timeOfImpact;
  }

  surface(): number {
    return 0;
  }
  water(): number {
    return this.sea ? 0 : -Infinity;
  }
  ground(): 'asphalt' {
    return 'asphalt';
  }
}

export interface Placement { y?: number; speed?: number; yaw?: number }

export class Bench<C extends VehicleController & { frame: { read(body: RAPIER.RigidBody): void } }> {
  readonly world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  readonly sky = new TestSky(this.world);
  readonly vehicle: Vehicle;
  readonly craft: C;
  fixedDt = 1 / 60;
  #rest = 0;

  constructor(def: VehicleDef, create: (vehicle: Vehicle, sky: Sky) => C, at: Placement = {}, sea = false) {
    const { y = 0, speed = 0, yaw = 0 } = at;
    this.sky.sea = sea;
    if (!sea) this.world.createCollider(RAPIER.ColliderDesc.cuboid(500, 1, 30000).setTranslation(0, -1, 0).setFriction(0.8));
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, y, 0).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCcdEnabled(true));
    for (const s of def.colliders as ReadonlyArray<ColliderShape & { shape: 'box' }>) this.world.createCollider(RAPIER.ColliderDesc.cuboid(...s.halfExtents).setTranslation(...s.center).setFriction(0.6), body);
    this.vehicle = {
      id: 1, def, body, mode: 'dynamic', health: 1000, engineOn: true, driver: { id: 1, kind: 'player' } as unknown as EntityRef,
      controls: { throttle: 0, brake: 0, steer: 0, handbrake: 0, pitch: 0, roll: 0, yaw: 0, collective: 0, boost: 0, horn: false },
      get position() {
        return body.translation();
      },
    } as unknown as Vehicle;
    this.world.step();
    this.craft = create(this.vehicle, this.sky);
    if (speed) {
      // As `vehicle.place` does with a velocity.
      body.setLinvel({ x: -Math.sin(yaw) * speed, y: 0, z: -Math.cos(yaw) * speed }, true);
      this.craft.reset?.();
    }
  }

  block(x: number, y: number, z: number, half: number): void {
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(half, y / 2, half).setTranslation(x, y / 2, z).setFriction(0.8));
  }

  /** `each` runs before every step and may move the controls; true ends the run. Returns the seconds that passed. */
  run(seconds: number, each?: (craft: C, time: number) => boolean | void, fps = 60): number {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      this.#rest += 1 / fps;
      while (this.#rest >= this.fixedDt - 1e-9) {
        this.#rest -= this.fixedDt;
        this.craft.fixedUpdate(this.fixedDt);
        this.world.timestep = this.fixedDt;
        this.world.step();
        this.craft.frame.read(this.vehicle.body);
        if (each?.(this.craft, i / fps)) return i / fps;
      }
    }
    return seconds;
  }
}
