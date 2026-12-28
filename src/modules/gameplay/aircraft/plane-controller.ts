import type { PlanePhysics, Point3, Vehicle, VehicleController, Vec3, WheelDef } from '@contracts';
import { angleDelta, clamp } from '@core/math/index.ts';
import { Airframe } from './airframe.ts';
import { AircraftEngine } from './engine.ts';
import { flyDirect, PlaneAssist, type Stick } from './plane-assist.ts';
import { PlaneDynamics } from './plane-dynamics.ts';
import { RigidFrame, set, setMass } from './rigid-frame.ts';
import { Rest } from './rest.ts';
import type { Sky } from './sky.ts';
import { Undercarriage } from './undercarriage.ts';
import { WaterContact } from './water-contact.ts';

/** Drives one plane: stick and lever in, forces out. */
export class PlaneController implements VehicleController {
  readonly vehicle: Vehicle;
  readonly frame = new RigidFrame();
  readonly dynamics: PlaneDynamics;
  readonly engine: AircraftEngine;
  readonly undercarriage: Undercarriage | null;
  readonly water: WaterContact;
  readonly retractable: boolean;
  /** The pilot wants the wheels out. */
  gearDown = true;
  assisted = true;
  /** Height of the wheels or floats over ground and water, metres. */
  height = 0;
  readonly rest = new Rest();
  readonly #sky: Sky;
  readonly #assist = new PlaneAssist();
  readonly #stick: Stick = { pitch: 0, roll: 0, yaw: 0 };
  readonly #centre: Point3;
  #speed = 0;
  /** Health of the last step. */
  #seen = 1000;
  /** Heading that is held on the ground. */
  #course = NaN;

  constructor(vehicle: Vehicle, sky: Sky) {
    const { def, body } = vehicle;
    if (def.physics.type !== 'plane') throw new Error(`${def.id} is no plane`);
    const physics: PlanePhysics = def.physics;
    this.vehicle = vehicle;
    this.#sky = sky;
    const jet = def.class === 'jet' || def.class === 'airliner';
    const k = new Airframe(physics, def.dimensions, jet);
    this.dynamics = new PlaneDynamics(k);
    this.engine = new AircraftEngine(jet);
    this.retractable = def.tags?.includes('retractable') ?? false;
    this.dynamics.gearOut = this.retractable ? 1 : 0;

    const wheels = def.wheels.length || physics.floats ? def.wheels : tricycle(def.dimensions.length, k.span);
    this.#centre = set(k.centre, 0, k.centre.y, centreOver(wheels));
    this.undercarriage = wheels.length ? new Undercarriage(wheels, physics.mass, this.#centre.z) : null;
    const lowest = Math.min(0, ...(def.colliders ?? []).map((c) => (c.shape === 'box' ? c.center[1] - c.halfExtents[1] : 0)));
    const keels = physics.floats ? { x: 0.12 * k.span, length: 0.75 * k.length, y: lowest } : { x: 0.05 * k.length, length: 0.6 * k.length, y: def.dimensions.height * 0.2 };
    this.water = new WaterContact(physics.mass, keels, physics.floats, this.#centre.z, k.stallSpeed);
    setMass(body, physics.mass, this.#centre, k.inertia);
    body.setLinearDamping(0);
    body.setAngularDamping(0);
  }

  /** Metres per second along the nose over ground. */
  get speed(): number {
    return this.#speed;
  }

  get rpm(): number {
    return this.engine.rpm(this.vehicle.engineOn, clamp(this.dynamics.flow.speed / this.dynamics.frame.cruise, 0, 1));
  }

  get gear(): number {
    return this.engine.lever > 0.02 ? 1 : 0;
  }

  get load(): number {
    return this.engine.power;
  }

  get grounded(): boolean {
    return (this.undercarriage?.load ?? 0) + this.water.load > 0.05;
  }

  reset(): void {
    this.#assist.reset();
    this.frame.read(this.vehicle.body);
    const v = this.#forward();
    // Put into the air with speed: the engine is running and the surfaces are set for flying.
    if (v > this.dynamics.frame.stallSpeed) this.engine.lever = this.engine.power = 0.65;
  }

  #heightAbove(): number {
    const { x, y, z } = this.frame.origin;
    return y - this.#sky.surface(x, y + 1, z);
  }

  fixedUpdate(dt: number): void {
    const { vehicle, frame: f, dynamics: d, engine, undercarriage } = this, { body, controls: c } = vehicle, sky = this.#sky;
    f.read(body);
    this.#speed = this.#forward();
    if (vehicle.health > this.#seen) this.#mend();
    this.#seen = vehicle.health;
    if (vehicle.mode !== 'dynamic') {
      // Held by a script or a cutscene: the instruments still have to know how high it hangs.
      if (vehicle.driver) this.height = this.#heightAbove();
      return;
    }

    const manned = vehicle.driver !== null, stick = this.#stick;
    engine.step(manned ? clamp(c.throttle, 0, 1) : 0, manned ? clamp(c.brake, 0, 1) : 1, vehicle.engineOn, vehicle.health, dt);
    stick.pitch = manned ? clamp(c.pitch, -1, 1) : 0;
    stick.roll = manned ? clamp(c.roll, -1, 1) : 0;
    stick.yaw = manned ? clamp(c.yaw, -1, 1) : 0;

    this.height = this.#heightAbove();
    d.clearance = this.height + this.vehicle.def.dimensions.height * 0.6;
    if (this.retractable) d.gearOut = clamp(d.gearOut + (this.gearDown ? dt : -dt) / 4, 0, 1);
    d.sense(f, sky.wind);
    d.thrust = d.frame.thrust(d.flow.speed, engine.power, d.flow.density);
    const grounded = this.grounded;
    if (this.assisted) this.#assist.fly(d, f, stick, this.height, grounded, engine.power, dt);
    else flyDirect(d, stick, dt);
    d.push(f, dt);

    // On the ground the hand that rolls in the air steers the nose wheel.
    const steer = manned ? this.#steer(clamp(c.steer - c.yaw, -1, 1), grounded) : 0, brake = manned ? Math.max(engine.lever < 0.05 ? c.brake : 0, c.handbrake) : 1;
    if (undercarriage && d.gearOut === Number(this.retractable)) undercarriage.push(f, sky, body, steer, brake, dt);
    this.water.push(f, sky, steer, dt);
    if (this.water.load > 0.3 && !this.water.floats) vehicle.engineOn = false;
    if (undercarriage && undercarriage.impact > 0) this.#hardLanding(undercarriage.impact);
    f.apply(body, dt);
    // Its own springs keep the body awake, so the vehicles module cannot see that it rests.
    if (this.rest.after(dt, !manned && engine.power < 0.02 && grounded && !this.water.load, f)) vehicle.mode = 'parked';
  }

  /** Something hit the plane at a world point, newton seconds: torn wings and tails lose lift for good. */
  strike(point: Vec3, impulse: number): void {
    const { frame: f, dynamics: { health, frame: k } } = this, [x, y, z] = point, o = f.origin;
    const at = f.toLocal({ x: x - o.x, y: y - o.y, z: z - o.z }, { x: 0, y: 0, z: 0 }), harm = clamp(impulse / (k.mass * 7), 0, 1);
    if (harm < 0.04) return;
    if (Math.abs(at.x) > 0.17 * k.span) {
      const side = at.x < 0 ? 'left' : 'right';
      // The further out, the smaller the piece that breaks off.
      health[side] = Math.max(0.1, health[side] - harm * (1.3 - Math.abs(at.x) / k.span));
    } else if (at.z > 0.25 * k.length) health.tail = Math.max(0.15, health.tail - harm);
  }

  /** New parts when somebody mended the vehicle. */
  #mend(): void {
    Object.assign(this.dynamics.health, { left: 1, right: 1, tail: 1 });
    if (this.undercarriage) this.undercarriage.broken = false;
  }

  dispose(): void {}

  #forward(): number {
    const { velocity: v, back: b } = this.frame;
    return -(v.x * b.x + v.y * b.y + v.z * b.z);
  }

  /** With nobody at the pedals the assistant keeps the nose on the runway, whatever the wind does. */
  #steer(wish: number, grounded: boolean): number {
    const { yaw } = this.frame;
    if (!grounded || !this.assisted || Math.abs(wish) > 0.05 || Number.isNaN(this.#course)) {
      this.#course = grounded && Math.abs(wish) <= 0.05 ? yaw : NaN;
      return wish;
    }
    return clamp(angleDelta(this.#course, yaw) * 6 + this.frame.spin.y * 1.5, -1, 1);
  }

  #hardLanding(sink: number): void {
    this.vehicle.health = Math.max(0, this.vehicle.health - (sink - 2.5) ** 2 * 45);
    this.undercarriage!.impact = 0;
  }
}

/** Weight a little in front of the main wheels, or behind them with a tail wheel. */
function centreOver(wheels: readonly WheelDef[]): number {
  if (!wheels.length) return 0;
  const mean = (list: readonly WheelDef[]) => list.reduce((a, w) => a + w.position[2], 0) / list.length;
  const small = wheels.filter((w) => w.steer), main = wheels.filter((w) => !w.steer);
  if (!small.length || !main.length) return mean(wheels);
  return mean(main) + 0.13 * (mean(small) - mean(main));
}

function tricycle(length: number, span: number): WheelDef[] {
  const wheel = (x: number, z: number, steer: boolean): WheelDef => ({ node: '', position: [x, 0.25, z], radius: 0.25, width: 0.15, steer, drive: false, handbrake: false });
  return [wheel(0, -0.27 * length, true), wheel(-0.11 * span, 0.04 * length, false), wheel(0.11 * span, 0.04 * length, false)];
}
