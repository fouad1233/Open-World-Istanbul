import type { BoatPhysics, Point3, Vehicle, VehicleController } from '@contracts';
import { clamp } from '@core/math/index.ts';
import { BoatDynamics, type Helm, type Sea } from './boat-dynamics.ts';
import { Hull } from './hull.ts';
import { Mooring, type Shore } from './mooring.ts';
import { RigidFrame, setMass } from './rigid-frame.ts';

/** Health below which the hull leaks. */
const LEAKS = 250;

/** Drives one boat: controls in, forces out. */
export class BoatController implements VehicleController {
  readonly vehicle: Vehicle;
  readonly hull: Hull;
  readonly dynamics: BoatDynamics;
  readonly mooring: Mooring;
  readonly frame = new RigidFrame();
  readonly #helm: Helm = { throttle: 0, steer: 0, running: false };
  readonly #last: Point3 = { x: NaN, y: 0, z: 0 };
  #speed = 0;

  constructor(vehicle: Vehicle, sea: Sea & Shore) {
    if (vehicle.def.physics.type !== 'boat') throw new Error(`${vehicle.def.id} is no boat`);
    const physics: BoatPhysics = vehicle.def.physics;
    this.vehicle = vehicle;
    this.hull = new Hull(physics);
    this.dynamics = new BoatDynamics(physics, this.hull, sea);
    this.mooring = new Mooring(physics, sea);
    setMass(vehicle.body, this.hull.mass, this.hull.centre, this.hull.inertia);
    vehicle.body.setLinearDamping(0);
    vehicle.body.setAngularDamping(0);
  }

  /** Signed metres per second over ground along the nose. */
  get speed(): number {
    return this.#speed;
  }

  get rpm(): number {
    return this.dynamics.engine.rpm;
  }

  get gear(): number {
    const { lever } = this.dynamics.engine;
    return lever < -0.02 ? -1 : lever > 0.02 ? 1 : 0;
  }

  fixedUpdate(dt: number): void {
    const { vehicle, frame: f, dynamics, mooring } = this, { body, controls } = vehicle;
    f.read(body);
    this.#speed = -(f.velocity.x * f.back.x + f.velocity.y * f.back.y + f.velocity.z * f.back.z);
    this.#noticeJump(dt);
    if (vehicle.mode !== 'dynamic') return;

    const helm = this.#helm;
    helm.running = vehicle.engineOn && vehicle.health > 0;
    helm.throttle = clamp(controls.throttle - controls.brake, -1, 1);
    helm.steer = clamp(controls.steer, -1, 1);
    if (vehicle.driver && controls.handbrake < 0.5) mooring.release();
    else mooring.tie(f);
    if (!vehicle.driver) helm.throttle = 0;

    dynamics.leak = Math.max(0, 1 - vehicle.health / LEAKS);
    dynamics.step(f, helm, dt);
    if (mooring.kind) mooring.pull(f);
    f.apply(body, dt);
    if (dynamics.flood >= 1) vehicle.engineOn = false;
  }

  /** A teleport is no wave: without this the water would hit the hull with the speed of the jump. */
  #noticeJump(dt: number): void {
    const { origin: o, velocity: v } = this.frame, last = this.#last;
    if (!(Math.hypot(o.x - last.x, o.y - last.y, o.z - last.z) < 2 + 3 * Math.hypot(v.x, v.y, v.z) * dt)) {
      this.dynamics.reset();
      this.mooring.release();
    }
    last.x = o.x;
    last.y = o.y;
    last.z = o.z;
  }

  dispose(): void {
    this.mooring.release();
  }
}
