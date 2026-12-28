import type { HelicopterPhysics, Point3, Vehicle, VehicleController, Vec3 } from '@contracts';
import { approach, clamp, damp, lerp, smoothstep } from '@core/math/index.ts';
import { airDensity } from './airframe.ts';
import { AircraftEngine } from './engine.ts';
import { RigidFrame, setMass } from './rigid-frame.ts';
import { Rest } from './rest.ts';
import type { Sky } from './sky.ts';
import { Undercarriage } from './undercarriage.ts';
import { WaterContact } from './water-contact.ts';

const GRAVITY = 9.81;
const DEG = Math.PI / 180;
/** Tilt that holds the top speed; the drag is made to fit. */
const TILT = 24 * DEG;
const BANK = 38 * DEG;
/** Lean that slows down when the stick is let go. */
const BRAKE = 19 * DEG;
/** Above this speed a turn is flown with bank, below it on the spot. */
const TURNS_BANK = 14;
/** Seconds the rotor needs from rest to full speed. */
const SPOOL = 6;
/** Sink rate with a dead engine that keeps the rotor turning, m/s. */
const AUTOROTATION = 9;
/** Deceleration out of it that uses up the turning rotor, m/s². */
const FLARE = 1.5;

/**
 * Drives one helicopter. Assisted, the collective asks for a climb rate, the stick for a tilt, and with both hands off it
 * brakes and hangs in the air. Without help the stick commands rates and the collective stays where it is put.
 */
export class HelicopterController implements VehicleController {
  readonly vehicle: Vehicle;
  readonly frame = new RigidFrame();
  readonly engine = new AircraftEngine(false);
  readonly undercarriage: Undercarriage | null;
  readonly water: WaterContact;
  /** Speed of the rotor, 1 = normal. */
  rotor = 0;
  /** Share of the greatest thrust in use, 0..1. */
  power = 0;
  assisted = true;
  /** Height of the skids over what is below, metres. */
  height = 0;
  /** Air speed, m/s, and the wind in it. */
  airspeed = 0;
  /** 0..1 left of main and tail rotor. */
  readonly health = { main: 1, tail: 1 };
  readonly rest = new Rest();
  readonly #p: HelicopterPhysics;
  readonly #sky: Sky;
  readonly #inertia: Point3;
  readonly #radius: number;
  readonly #climb: number;
  /** Deceleration for a landing, m/s². */
  readonly #brake: number;
  readonly #skids: number;
  readonly #hold: Point3 = { x: 0, y: 0, z: 0 };
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };
  readonly #down: Point3 = { x: 0, y: -1, z: 0 };
  #speed = 0;
  /** Health of the last step. */
  #seen = 1000;
  #lever = 0;
  /** Height that is held, NaN while it changes. */
  #level = NaN;
  #landed = true;

  constructor(vehicle: Vehicle, sky: Sky) {
    const { def, body } = vehicle;
    if (def.physics.type !== 'helicopter') throw new Error(`${def.id} is no helicopter`);
    const p: HelicopterPhysics = (this.#p = def.physics), { length: L, height: H } = def.dimensions;
    this.vehicle = vehicle;
    this.#sky = sky;
    this.#radius = 0.46 * L;
    this.#climb = clamp((p.lift - 1) * 22, 5, 14);
    this.#brake = clamp((p.lift - 1) * GRAVITY * 0.5, 0.8, 3);
    this.#skids = Math.min(0, ...(def.colliders ?? []).map((c) => (c.shape === 'box' ? c.center[1] - c.halfExtents[1] : 0)));
    const centre = { x: 0, y: H * 0.42, z: 0 };
    this.#inertia = { x: p.mass * (0.17 * L) ** 2, y: p.mass * (0.17 * L) ** 2, z: p.mass * (0.28 * H) ** 2 };
    this.undercarriage = def.wheels.length ? new Undercarriage(def.wheels, p.mass, 0) : null;
    this.water = new WaterContact(p.mass, { x: 0.1 * L, length: 0.35 * L, y: H * 0.1 }, false, 0, 20);
    setMass(body, p.mass, centre, this.#inertia);
    body.setLinearDamping(0);
    body.setAngularDamping(0);
    this.reset();
  }

  get speed(): number {
    return this.#speed;
  }

  get rpm(): number {
    return this.rotor * 400;
  }

  get gear(): number {
    return this.rotor > 0.9 ? 1 : 0;
  }

  get load(): number {
    return this.power;
  }

  get grounded(): boolean {
    return this.#landed;
  }

  reset(): void {
    this.frame.read(this.vehicle.body);
    this.#hold.x = this.#hold.y = this.#hold.z = 0;
    this.#lever = 0;
    this.#level = NaN;
    this.height = this.#measure();
    this.#landed = this.height < 0.3;
    if (this.#landed) return;
    // Put into the air: the rotor turns already and carries the weight.
    this.rotor = 1;
    this.#lever = 1 / this.#p.lift;
  }

  fixedUpdate(dt: number): void {
    const { vehicle, frame: f, health } = this, { body, controls: c } = vehicle, sky = this.#sky, p = this.#p;
    f.read(body);
    this.#speed = -(f.velocity.x * f.back.x + f.velocity.y * f.back.y + f.velocity.z * f.back.z);
    if (vehicle.health > this.#seen) this.#mend();
    this.#seen = vehicle.health;
    if (vehicle.mode !== 'dynamic') {
      // Held by a script or a cutscene: the instruments still have to know how high it hangs.
      if (vehicle.driver) this.height = this.#measure();
      return;
    }

    const manned = vehicle.driver !== null, running = vehicle.engineOn && !this.engine.failed;
    this.engine.step(1, 0, vehicle.engineOn, vehicle.health, dt);
    if (running) this.rotor = approach(this.rotor, manned ? 1 : this.#landed ? 0 : 0.9, dt / SPOOL);
    else {
      // The air that streams up through a rotor without an engine keeps it turning: enough for one landing.
      const windmill = this.#landed ? 0 : clamp(-f.velocity.y / AUTOROTATION, 0, 1) * 1.05;
      this.rotor = approach(this.rotor, windmill, dt / (this.#landed || windmill > this.rotor ? 8 : 40));
    }
    this.height = this.#measure();

    const up = manned ? clamp(c.collective, -1, 1) : -0.5, pitch = manned ? clamp(c.pitch, -1, 1) : 0, roll = manned ? clamp(c.roll, -1, 1) : 0;
    const turn = manned ? clamp(c.yaw, -1, 1) : 0;
    this.#landed = this.#isLanded(up);

    const { wind } = sky, density = airDensity(f.centre.y) / airDensity(0), spin = f.toLocal(f.spin, this.#v);
    const [sx, sy, sz] = [spin.x, spin.y, spin.z];
    // Greatest thrust: more in the cushion of air near the ground.
    const near = 0.15 * Math.exp((-1.6 * Math.max(0, this.height)) / this.#radius);
    const most = p.mass * GRAVITY * p.lift * this.rotor ** 2 * density * (1 + near) * health.main;
    const flat = Math.hypot(f.back.x, f.back.z) || 1, fx = -f.back.x / flat, fz = -f.back.z / flat;
    const ahead = f.velocity.x * fx + f.velocity.z * fz, side = -f.velocity.x * fz + f.velocity.z * fx;

    let thrust: number, wantX: number, wantY: number, wantZ: number;
    const agile = clamp(p.agility, 0.4, 2.5), tone = 3.6 * Math.sqrt(agile), fly = this.#landed ? 0 : smoothstep(0.5, 0.95, this.rotor);
    if (this.assisted) {
      const fast = smoothstep(TURNS_BANK * 0.6, TURNS_BANK * 1.6, ahead), rate = turn * 1.5 * agile;
      const nose = this.#tilt(pitch, -1, ahead, 'z', dt), lean = this.#tilt(roll, 1, side, 'x', dt);
      // Going fast, turning means banking, and banking means turning.
      const bank = clamp(lean + fast * Math.atan((-rate * 0.45 * ahead) / GRAVITY) * (1 - Math.abs(roll)), -BANK, BANK);
      const yawRate = lerp(rate, (-GRAVITY / Math.max(8, ahead)) * Math.tan(clamp(f.roll, -BANK, BANK)), fast);
      wantX = tone * tone * (nose - f.pitch) - 2 * tone * sx;
      wantZ = -(tone * tone * (bank - f.roll) + 2 * tone * sz);
      wantY = 4 * (yawRate - sy);
      let climb = up > 0 ? up * this.#climb : up * this.#climb * 0.8;
      // Hands off: stop, and stay at that height.
      if (up !== 0 || !running) this.#level = NaN;
      else if (Number.isNaN(this.#level)) this.#level = Math.abs(f.velocity.y) < 0.4 ? f.origin.y : NaN;
      else climb = clamp((this.#level - f.origin.y) * 0.8, -1.5, 1.5);
      if (!running) climb = -AUTOROTATION;
      // Only as fast as it can still be stopped before the ground.
      climb = Math.max(climb, -0.7 - Math.sqrt(2 * (running ? this.#brake : FLARE) * Math.max(0, this.height)));
      const push = GRAVITY + 2.2 * (climb - f.velocity.y) + this.#hold.y;
      if (fly > 0 && up === 0) this.#hold.y = clamp(this.#hold.y + (climb - f.velocity.y) * 0.8 * dt, -2, 2);
      thrust = (p.mass * push) / Math.max(0.6, f.up.y);
    } else {
      this.#lever = clamp(this.#lever + up * 0.45 * dt, 0, 1);
      wantX = 5 * agile * (pitch * 1.3 - sx);
      wantZ = -5 * agile * (roll * 1.7 + sz);
      wantY = 4 * (turn * 1.5 * agile - sy);
      thrust = this.#lever * most;
    }
    thrust = clamp(thrust, 0, most) * (this.assisted ? fly : smoothstep(0.3, 0.9, this.rotor));
    this.power = damp(this.power, most > 0 ? thrust / most : 0, 8, dt);

    f.pushLocal(0, thrust, 0);
    const I = this.#inertia, grip = this.rotor * fly;
    f.twist(I.x * wantX * grip * health.main, I.y * (wantY * health.tail + (1 - health.tail) * 5 * this.power) * grip, I.z * wantZ * grip * health.main);

    // Drag of the body in the moving air, fitted to the top speed.
    const ax = f.velocity.x - wind.x, ay = f.velocity.y - wind.y, az = f.velocity.z - wind.z, v = (this.airspeed = Math.hypot(ax, ay, az));
    const drag = ((p.mass * GRAVITY * Math.tan(TILT)) / (p.topSpeedKmh / 3.6) ** 2) * v * density;
    f.push(-ax * drag, -ay * drag * 2.5, -az * drag);

    this.undercarriage?.push(f, sky, body, 0, manned ? c.handbrake : 1, dt);
    this.water.push(f, sky, 0, dt);
    if (this.water.load > 0.3) vehicle.engineOn = false;
    f.apply(body, dt);
    // Its own forces keep the body awake, so the vehicles module cannot see that it rests.
    if (this.rest.after(dt, !manned && this.rotor === 0 && this.#landed, f)) vehicle.mode = 'parked';
  }

  /** Something hit the machine at a world point, newton seconds. The tail rotor is the tender part. */
  strike(point: Vec3, impulse: number): void {
    const { frame: f, health } = this, [x, y, z] = point, o = f.origin, { length: L, height: H } = this.vehicle.def.dimensions;
    const at = f.toLocal({ x: x - o.x, y: y - o.y, z: z - o.z }, { x: 0, y: 0, z: 0 }), harm = clamp(impulse / (this.#p.mass * 6), 0, 1);
    if (harm < 0.04) return;
    if (at.z > 0.28 * L) health.tail = Math.max(0, health.tail - 2 * harm);
    else if (at.y > 0.8 * H) health.main = Math.max(0.3, health.main - harm);
  }

  /** New parts when somebody mended the vehicle. */
  #mend(): void {
    this.health.main = this.health.tail = 1;
    if (this.undercarriage) this.undercarriage.broken = false;
  }

  dispose(): void {}

  /**
   * Wanted angle for one axis: the stick asks for a tilt, let go it leans against the movement until the machine stands
   * still over the ground. `sense` is the sign of the angle that speeds up; `hold` keeps the lean against the wind.
   */
  #tilt(stick: number, sense: 1 | -1, speed: number, hold: 'x' | 'z', dt: number): number {
    const most = hold === 'x' ? BANK : TILT;
    if (Math.abs(stick) > 0.04) {
      this.#hold[hold] = damp(this.#hold[hold], 0, 0.5, dt);
      return stick * most;
    }
    if (Math.abs(speed) < 4 && !this.#landed) this.#hold[hold] = clamp(this.#hold[hold] - speed * 0.03 * dt, -0.35, 0.35);
    // Gentle from high speed, firm at the end.
    return sense * clamp(this.#hold[hold] - speed * 0.075, -BRAKE, BRAKE);
  }

  /** Rests on its skids and nobody pulls the collective. */
  #isLanded(up: number): boolean {
    if (this.height > 0.35 || this.frame.up.y < 0.7) return false;
    return up <= 0.02 && (this.#landed || Math.abs(this.frame.velocity.y) < 0.6);
  }

  /** Height of the skids above roof, ground or water. */
  #measure(): number {
    const f = this.frame, { x, z } = f.origin, foot = f.origin.y + this.#skids, from = f.point(0, 1, 0, this.#v);
    const roof = from.y - this.#sky.ray(from, this.#down, 40, this.vehicle.body);
    return foot - Math.max(roof, this.#sky.surface(x, f.origin.y + 1, z));
  }
}
