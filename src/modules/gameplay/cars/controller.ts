import type RAPIER from '@dimforge/rapier3d-compat';
import type { Vehicle, VehicleController } from '@contracts';
import { approach, clamp } from '@core';
import { Drivetrain } from './drivetrain.ts';
import type { TyreEffects } from './effects.ts';
import { BodyFrame } from './frame.ts';
import { carSpec, G, type CarSpec } from './spec.ts';
import { Steering } from './steering.ts';
import { surfaceGrip, SURFACES } from './surfaces.ts';
import { rollTyre, type TyreInput } from './tyre.ts';
import { Wheel, type Road } from './wheel.ts';

export interface Conditions extends Road {
  groupsOf(body: RAPIER.RigidBody): number;
  /** 0..1 */
  readonly wetness: number;
  readonly snow: number;
  /** Near the player: smoother wheels, smoke and marks. */
  fine(vehicle: Vehicle): boolean;
  effects?(vehicle: Vehicle, wheels: readonly Wheel[]): TyreEffects | null;
}

/** Pedals after the gearbox has decided what they mean. */
export interface Pedals {
  throttle: number;
  brake: number;
  handbrake: number;
}

const HOLD_SPEED = 0.35;
/** Rapier spreads gravity over four small steps; on average a body moves with this share of the speed it gains in one step. */
const GRAVITY_SHARE = 0.625;
/** Seconds without any movement until a standing car sleeps; it wakes with the first touch of a pedal or a bump. */
const DOZE = 0.4;

/** Everything on wheels: pedals and gearbox, springs, tyres. Subclasses say how it keeps its balance. Call `reset` before the first step. */
export abstract class WheeledController implements VehicleController {
  readonly wheels: Wheel[];
  braking = false;
  speed = 0;
  /** Seconds without a wheel on the ground. */
  airborne = 0;
  protected readonly vehicle: Vehicle;
  protected readonly spec: CarSpec;
  protected readonly frame: BodyFrame;
  protected readonly engine: Drivetrain;
  protected readonly steering: Steering;
  protected readonly on: Conditions;
  protected readonly pedals: Pedals = { throttle: 0, brake: 0, handbrake: 0 };
  /** Share of the weight that stands on the ground, 0..1. */
  protected standing = 0;
  /** Mean grip under the wheels, and share of loose ground. */
  protected grip: number;
  /** 1 while the handbrake is pulled, fading after it. */
  protected loose = 0;
  /** Angle from the nose to the way it moves, right positive. */
  protected drift = 0;
  /** Radians per second a tracked vehicle turns with its tracks; tyres do not resist it. */
  protected pivot = 0;
  /** Seconds it has not moved. */
  #still = 0;
  #effects: TyreEffects | null | undefined;
  readonly #ray: RAPIER.Ray;
  readonly #tyre: TyreInput;

  constructor(vehicle: Vehicle, conditions: Conditions) {
    this.vehicle = vehicle;
    this.on = conditions;
    this.spec = carSpec(vehicle.def);
    this.frame = new BodyFrame(vehicle.body);
    this.engine = new Drivetrain(this.spec);
    this.steering = new Steering(this.spec);
    this.wheels = this.spec.wheels.map((w, i) => new Wheel(w, i));
    this.grip = this.spec.physics.grip;
    this.#ray = new conditions.rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    this.#tyre = { load: 0, radius: 0, inertia: 1, grip: 1, slide: this.spec.slide, along: 0, across: 0, drive: 0, brake: 0, massAlong: 0, massAcross: 0 };
  }

  get rpm(): number {
    return this.engine.rpm;
  }
  get gear(): number {
    return this.engine.gear;
  }
  get load(): number {
    return this.engine.load;
  }

  reset(): void {
    this.frame.read();
    const v = (this.speed = this.frame.forward);
    for (const w of this.wheels) w.reset(v, 0);
    this.engine.reset(v);
    this.steering.reset();
    this.loose = this.airborne = this.#still = 0;
  }

  dispose(): void {
    this.#effects?.dispose();
  }

  update(dt: number): void {
    if (this.#effects === undefined && this.on.fine(this.vehicle)) this.#effects = this.on.effects?.(this.vehicle, this.wheels) ?? null;
    this.#effects?.update(dt, this.speed, this.on.wetness, this.on.fine(this.vehicle));
  }

  /** Lean, help against spinning, behaviour in the air. */
  protected abstract balance(dt: number): void;
  /** Where the force of a tyre pulls: lower than the axle the body rolls, at the height of the centre it does not. */
  protected abstract lever(wheel: Wheel): number;

  fixedUpdate(dt: number): void {
    const { frame: f, spec: s, wheels, steering, on } = this;
    if (this.#still > DOZE && this.#dozes(dt)) return;
    f.read();
    const v = (this.speed = f.forward), side = f.sideways;
    this.#readPedals(dt, v);
    const { pedals } = this;

    const groups = on.groupsOf(f.body), lead = Math.abs(v) > 0.5 && on.fine(this.vehicle) ? Math.sign(v) : 0;
    let standing = 0, grip = 0, contacts = 0;
    for (const w of wheels) {
      w.probe(f, s, on, this.#ray, groups, lead);
      if (!w.grounded) continue;
      contacts++;
      standing += w.spec.share;
      grip += surfaceGrip(SURFACES[w.surface], on.wetness, on.snow, s.offroad);
    }
    this.standing = standing;
    if (contacts) this.grip = (s.physics.grip * grip) / contacts;
    this.airborne = contacts ? 0 : this.airborne + dt;

    this.loose = pedals.handbrake > 0.3 && v > 2 ? 1 : approach(this.loose, 0, dt / 0.9);
    this.drift = v > 2 ? Math.atan2(side, v) : 0;
    steering.step(dt, this.vehicle.controls.steer, v, this.drift, this.grip, this.assist);
    this.#springs(dt);
    this.#tyres(dt);
    this.#air(v);
    this.balance(dt);
    f.apply(dt);
    for (const w of wheels) w.advance(dt, s);
    this.#watchStill(dt);
  }

  #watchStill(dt: number): void {
    const { frame: f, pedals: p } = this, { velocity: u, spin: w } = f;
    // Gravity of one step is always in the vertical speed.
    const calm = p.throttle === 0 && this.standing > 0.9 && u.x * u.x + u.z * u.z < 0.002 && Math.abs(u.y) < 0.1 && w.x * w.x + w.y * w.y + w.z * w.z < 0.001;
    this.#still = calm && this.wheels.every((o) => !o.grounded || (o.ground.x === 0 && o.ground.z === 0 && o.ground.y === 0)) ? this.#still + dt : 0;
    if (this.#still > DOZE) f.body.sleep();
  }

  /** True while nothing happens: only the front wheels follow the steering wheel. */
  #dozes(dt: number): boolean {
    const { controls: c, engineOn } = this.vehicle;
    if (!this.frame.body.isSleeping() || (engineOn && (c.throttle !== 0 || (c.brake > 0.05 && this.vehicle.driver?.kind === 'player')))) {
      this.#still = 0;
      return false;
    }
    this.speed = 0;
    this.engine.step(dt, 0, 0, 0, false, engineOn);
    this.steering.step(dt, c.steer, 0, 0, this.grip, 0);
    for (const w of this.wheels) if (w.spec.def.steer) w.steer = this.steering.wheelAngle(w.spec.def.position[0], w.spec.def.position[2]);
    return true;
  }

  /** 0..1 how much the front wheels follow a slide by themselves. */
  protected get assist(): number {
    return 0.55;
  }

  #readPedals(dt: number, v: number): void {
    const { controls: c, driver, engineOn } = this.vehicle, p = this.pedals, player = driver?.kind === 'player';
    let throttle = clamp(c.throttle, -1, 1), brake = clamp(c.brake, 0, 1);
    // The brake pedal of the player becomes reverse once the car stands.
    if (player && brake > 0.05 && throttle <= 0.05 && v < 0.6 && this.standing > 0) throttle = -brake;
    if (throttle < -0.02) {
      if (v > 0.8) [throttle, brake] = [0, Math.max(brake, -throttle)];
      else {
        if (this.engine.gear > 0) this.engine.gear = -1;
        [throttle, brake] = [-throttle, 0];
      }
    } else if (this.engine.gear < 0) {
      if (v < -0.8 && throttle > 0.02) [throttle, brake] = [0, Math.max(brake, throttle)];
      else if (throttle > 0.02 || v > -0.2) this.engine.gear = 1;
    }
    this.braking = brake > 0.05;
    p.throttle = engineOn ? throttle : 0;
    p.handbrake = clamp(c.handbrake, 0, 1);
    // Whoever jumps out does not pull the lever: it rolls on and stops by itself, except on the steepest streets.
    if (!driver && !engineOn) p.handbrake = Math.abs(v) > 3 ? 0.18 : 1;
    // Standing still it stays where it is, also on the steepest street.
    if (p.throttle < 0.02 && Math.abs(v) < HOLD_SPEED) brake = Math.max(brake, 0.6);
    p.brake = brake;
  }

  #springs(dt: number): void {
    const { frame: f, spec: s, wheels } = this, at = SCRATCH;
    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i]!;
      if (!w.grounded) {
        w.load = 0;
        continue;
      }
      const v = f.velocityAt(w.point, at), n = w.normal, g = w.ground;
      const rising = -((v.x - g.x) * n.x + (v.y - g.y - G * GRAVITY_SHARE * dt) * n.y + (v.z - g.z) * n.z);
      // Anti-roll bar: the wheel opposite on the same axle takes part.
      const other = wheels[i ^ 1], pair = other && Math.abs(other.spec.def.position[2] - w.spec.def.position[2]) < 0.3 ? other : null;
      const roll = pair ? (w.squeeze - pair.squeeze) * w.spec.spring * 0.2 : 0;
      const force = w.carry(s, rising, clamp(roll, -w.spec.mass * G, w.spec.mass * G));
      f.pushAt(n.x * force, n.y * force, n.z * force, w.point);
    }
  }

  #tyres(dt: number): void {
    const { frame: f, spec: s, wheels, steering, on, pedals, engine } = this, tyre = this.#tyre, v = this.speed;
    let omega = 0, slipping = 0;
    for (const w of wheels) {
      if (!w.spec.def.drive) continue;
      omega += w.omega / s.driven;
      slipping = Math.max(slipping, w.slip);
    }
    const drive = engine.step(dt, pedals.throttle, omega, v, slipping < 1.6 && this.standing > 0.3, this.vehicle.engineOn) / s.driven;
    const help = this.traction, contact = SCRATCH, pull = PULL;
    for (const w of wheels) {
      const { def } = w.spec, r = def.radius;
      w.steer = def.steer ? steering.wheelAngle(def.position[0], def.position[2]) : 0;
      let torque = def.drive ? drive + (omega - w.omega) * w.spec.mass * 0.6 * r : 0;
      let brake = pedals.brake * w.spec.brake * this.brakeShare(w);
      if (!w.grounded) {
        const free = w.omega + (torque / (w.spec.inertia + 0.4)) * dt, stop = ((brake + (def.handbrake ? pedals.handbrake * 4000 * r : 0) + 1) / w.spec.inertia) * dt;
        w.omega = clamp(approach(free, 0, Math.min(stop, 40)), -s.topSpeed * 1.1 / r, s.topSpeed * 1.1 / r);
        w.slip = 0;
        continue;
      }
      // Axes of the wheel on the road.
      const n = w.normal, sin = Math.sin(w.steer), cos = Math.cos(w.steer), { right, back } = f;
      let fx = -back.x * cos - right.x * sin, fy = -back.y * cos - right.y * sin, fz = -back.z * cos - right.z * sin;
      const d = fx * n.x + fy * n.y + fz * n.z;
      fx -= n.x * d;
      fy -= n.y * d;
      fz -= n.z * d;
      const l = 1 / Math.hypot(fx, fy, fz);
      fx *= l;
      fy *= l;
      fz *= l;
      const sx = fy * n.z - fz * n.y, sy = fz * n.x - fx * n.z, sz = fx * n.y - fy * n.x;
      const u = f.velocityAt(w.point, contact), g = w.ground;
      // Gravity of this step belongs to the speed the tyre has to stop, or parked cars creep downhill.
      const ux = u.x - g.x, uy = u.y - g.y - G * GRAVITY_SHARE * dt, uz = u.z - g.z;

      const feel = SURFACES[w.surface], rest = w.spec.mass * G;
      // More weight on a tyre brings more grip, but less for every kilogram.
      const mu = s.physics.grip * surfaceGrip(feel, on.wetness, on.snow, s.offroad) * clamp(1.06 - 0.06 * (w.load / rest), 0.75, 1.05);
      const hold = mu * w.load * r;
      tyre.across = ux * sx + uy * sy + uz * sz;
      tyre.along = ux * fx + uy * fy + uz * fz - this.pivot * def.position[0];
      const lean = Math.min(1, Math.abs(tyre.across) / Math.max(Math.abs(tyre.along), 1) / 0.14);
      if (help > 0 && def.drive && !(def.handbrake && pedals.handbrake > 0.3)) {
        const most = hold * (1 + (1 - help) * 1.5) * (1 - 0.45 * help * lean);
        torque = clamp(torque, -most, most);
        if (w.slip > 1.5) torque /= 1 + (w.slip - 1.5) * help;
      }
      // Hidden ABS: just enough to stay before the edge, and some grip is kept for steering.
      if (Math.abs(v) > 1.5) brake = Math.min(brake, hold * (0.98 - 0.3 * lean));
      let slide = s.slide, sideGrip = this.pivot ? 0.3 : 1;
      if (def.handbrake && pedals.handbrake > 0.05) {
        brake += pedals.handbrake * hold * 1.6;
        if (v > 2) sideGrip = 1 - 0.28 * pedals.handbrake;
      }
      if (this.loose > 0 && def.handbrake) slide *= 1 - 0.08 * this.loose;
      tyre.load = w.load;
      tyre.radius = r;
      tyre.inertia = w.spec.inertia + (def.drive ? (0.02 * engine.ratio() ** 2) / s.driven : 0);
      tyre.grip = mu * sideGrip;
      tyre.slide = slide;
      tyre.drive = torque;
      tyre.brake = brake + feel.drag * w.load * r;
      const mass = Math.min(w.load / G, w.spec.mass * 1.8);
      tyre.massAlong = mass * s.yieldAlong;
      tyre.massAcross = mass * s.yieldAcross;
      const out = rollTyre(tyre, w.omega, dt, w.result);
      w.omega = out.omega;
      w.slip = out.slip;
      w.stick(tyre.along, tyre.across, tyre.grip * w.load);
      const p = w.point, h = this.lever(w);
      pull.x = p.x + n.x * h;
      pull.y = p.y + n.y * h;
      pull.z = p.z + n.z * h;
      f.pushAt(sx * out.across, sy * out.across, sz * out.across, pull);
      f.pushAt(fx * out.along, fy * out.along, fz * out.along, p);
    }
  }

  /** 0..1 for vehicles that must not brake with both wheels at once. */
  protected brakeShare(_wheel: Wheel): number {
    return 1;
  }

  /** 0..1 hidden help against spinning wheels. */
  protected get traction(): number {
    return this.loose > 0.5 ? 0 : 0.85 - 0.45 * this.spec.physics.drift;
  }

  #air(v: number): void {
    const { frame: f, spec: s } = this, { velocity: u, up } = f, fast = Math.hypot(u.x, u.y, u.z);
    f.push(-u.x * fast * s.drag, -u.y * fast * s.drag, -u.z * fast * s.drag);
    if (s.downforce && this.standing > 0) {
      const down = Math.min(s.downforce * v * v, s.physics.mass * G * 2.5);
      f.push(-up.x * down, -up.y * down, -up.z * down);
    }
  }
}

const SCRATCH = { x: 0, y: 0, z: 0 };
const PULL = { x: 0, y: 0, z: 0 };
