import type { BoatPhysics, Point3 } from '@contracts';
import { clamp, damp, lerp, smoothstep } from '@core/math/index.ts';
import { Engine, windForce } from './engine.ts';
import type { Hull } from './hull.ts';
import type { RigidFrame } from './rigid-frame.ts';

const GRAVITY = 9.81;
const DEG = Math.PI / 180;

/** What a boat feels of the world. Everything but the waves may be missing. */
export interface Sea {
  heightAt(x: number, z: number): number;
  /** Bed below y = 0; 0 where the map has land. */
  depthAt(x: number, z: number): number;
  current(x: number, z: number, out: Point3): Point3;
  readonly wind: Readonly<Point3>;
}

export interface Helm {
  /** -1..1 */
  throttle: number;
  /** -1..1, positive to the right. */
  steer: number;
  running: boolean;
}

/** Forces of water and wind on one boat, per step. Reads and pushes through the frame; owns no body. */
export class BoatDynamics {
  readonly engine: Engine;
  /** Speed through the water along the nose, m/s. */
  speed = 0;
  /** 0..1, how much of the hull and of the propeller is in the water. */
  wet = 1;
  propeller = 1;
  /** Water in the boat, 0..1; at 1 it goes down. */
  flood = 0;
  /** 0..1, size of the hole in the hull. */
  leak = 0;
  /** Hardest hit of the bow on the water since somebody set it back to 0, m/s. */
  slam = 0;
  aground = false;
  /** m/s of the water under the hull. */
  readonly current: Point3 = { x: 0, y: 0, z: 0 };
  capsized = false;
  readonly hull: Hull;
  readonly #p: BoatPhysics;
  readonly #sea: Sea;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };
  /** Sideways acceleration that the hull takes in a bend, smoothed: the boat leans into it. */
  #lean = 0;
  #upsideDown = 0;
  /** Slope of the water under the hull: rise towards the bow, fall towards the right side. */
  readonly #slope = { ahead: 0, right: 0 };
  #fresh = true;

  constructor(p: BoatPhysics, hull: Hull, sea: Sea) {
    this.#p = p;
    this.hull = hull;
    this.#sea = sea;
    this.engine = new Engine(p, hull.freeboard);
  }

  /** Forget the last step, for example after a teleport. */
  reset(): void {
    this.#fresh = true;
    this.slam = 0;
  }

  step(f: RigidFrame, helm: Helm, dt: number): void {
    this.#float(f, dt);
    this.#sea.current(f.centre.x, f.centre.z, this.current);
    this.#drive(f, helm, dt);
    this.#blow(f);
    this.#touchBed(f);
    this.#right(f, helm, dt);
    this.#fresh = false;
  }

  /** Buoyancy, damping against the moving surface, push of the wave slope, water over the side. */
  #float(f: RigidFrame, dt: number): void {
    const { hull } = this, { points, draft, freeboard, mass } = hull;
    const damping = 2 * lerp(0.42, 0.3, this.#p.planing) * Math.sqrt(hull.stiffness.heave * mass);
    const heavy = 1 - 0.55 * this.flood, inverted = f.up.y < 0;
    let wet = 0, over = 0, along = 0, across = 0, zz = 0, xx = 0, mean = 0, carried = 0, slam = 0;
    for (const c of points) {
      const p = f.point(c.x, inverted ? freeboard : -draft, c.z, this.#at);
      c.water = this.#sea.heightAt(p.x, p.z);
      c.before = c.depth;
      c.depth = (c.water - p.y) / Math.max(0.35, Math.abs(f.up.y));
      if (this.#fresh) c.before = c.depth;
      mean += c.water * c.share;
      if (c.depth <= 0) continue;
      wet += c.share * Math.min(1, c.depth / (0.3 * draft));
      if (c.depth > draft + freeboard) over += c.share;
      const rate = clamp((c.depth - c.before) / dt, -30, 30), carry = hull.buoyancy(c, c.depth) * heavy;
      const soak = Math.min(1, c.depth / (0.5 * draft));
      if (c.z < 0 && c.before <= 0) slam = Math.max(slam, rate);
      // The surface can push hard but hardly pull: a hull that leaves the water does not stick to it.
      const up = Math.max(carry + clamp(damping * c.share * soak * rate, -0.8 * carry, 3 * GRAVITY * mass * c.share), 0);
      carried += carry;
      f.push(0, up, 0, f.point(c.x, hull.buoyancyY, c.z, this.#at));
    }
    for (const c of points) {
      const z = c.z - hull.centre.z, h = c.water - mean;
      along += h * z * c.share;
      across += h * c.x * c.share;
      zz += z * z * c.share;
      xx += c.x * c.x * c.share;
    }
    this.wet = Math.min(1, wet * 1.6);
    this.slam = Math.max(this.slam, slam);
    // Gravity along the slope of the wave under the hull.
    const down = -Math.min(carried, 1.5 * GRAVITY * mass);
    const slopeZ = clamp(along / zz, -0.5, 0.5), slopeX = clamp(across / xx, -0.5, 0.5);
    this.#slope.ahead = -slopeZ;
    this.#slope.right = -slopeX;
    f.push(down * (f.right.x * slopeX + f.back.x * slopeZ), 0, down * (f.right.z * slopeX + f.back.z * slopeZ));
    // An open boat fills in seconds when the sea comes over its side and is pumped dry in a minute.
    const size = Math.sqrt(hull.length / 6);
    this.flood = clamp(this.flood + (over > 0.05 ? (over * 0.35) / size : this.leak > 0 ? this.leak / 25 : -1 / 60) * dt, 0, 1);
  }

  /** Propeller, rudder, resistance, keel, planing. */
  #drive(f: RigidFrame, helm: Helm, dt: number): void {
    const { hull, engine } = this, p = this.#p, { mass, length, draft } = hull, w = this.current;
    const stern = f.point(0, -0.9 * draft, 0.46 * length, this.#at);
    this.propeller = f.up.y > 0.2 ? smoothstep(-0.25 * draft, 0.35 * draft, this.#sea.heightAt(stern.x, stern.z) - stern.y) : 0;
    engine.step(helm.throttle, helm.running && this.flood < 1, this.propeller, dt);

    // Everything below works along the surface: nose direction without its rise.
    const flat = Math.hypot(f.back.x, f.back.z) || 1, fx = -f.back.x / flat, fz = -f.back.z / flat;
    const vx = f.velocity.x - w.x, vz = f.velocity.z - w.z;
    const u = vx * fx + vz * fz, side = -vx * fz + vz * fx;
    this.speed = u;

    const thrust = engine.thrust(u) * this.propeller;
    f.pushLocal(0, 0, -thrust, stern);

    const drag = Math.sign(u) * engine.resistance(u) * this.wet * (1 + this.flood);
    // The keel holds the boat on its course; a skimming hull slides at the limit.
    const limit = GRAVITY * lerp(0.5, 0.95, p.planing);
    const hold = clamp(side * (0.12 + (1.25 * Math.abs(u) + 0.5 * Math.abs(side)) / length), -limit, limit);
    const at = f.point(0, lerp(-0.5 * draft, hull.centre.y, p.planing), hull.centre.z, this.#at);
    f.push(-fx * drag + fz * hold * mass, 0, -fz * drag - fx * hold * mass, at);

    // Rudder: needs flow, its own or that of the propeller.
    const v = Math.abs(u), flow = clamp(u / (0.3 * engine.topSpeed), -1, 1);
    const wash = engine.lever * this.propeller * lerp(0.15, 0.4, p.planing) * (1 - Math.abs(flow));
    const circle = (lerp(0.42, 1.1, p.planing) * v) / length + 0.25 * p.turnRate;
    const most = Math.min(circle, (0.9 * limit) / Math.max(1, v));
    const rate = clamp(-helm.steer * p.turnRate * clamp(flow + wash, -1, 1), -most, most);
    f.turn((hull.inertia.y * (rate - f.spin.y) * Math.min(1, this.wet + 0.05)) / clamp(0.06 * length ** 0.95, 0.2, 9));

    // Skimming: the speed carries the hull, holds its nose a little up and leans it into the bend.
    const hump = engine.humpSpeed, skim = p.planing * smoothstep(0.7 * hump, 2 * hump, v) * this.wet;
    f.push(0, 0.6 * skim * mass * GRAVITY * Number(u > 0), 0);
    const climb = p.planing * DEG * 4.5 * Math.exp(-(((v - 1.1 * hump) / (0.5 * hump)) ** 2));
    f.twist(hull.stiffness.pitch * climb * this.wet, 0, 0);
    this.#lean = damp(this.#lean, clamp(-f.spin.y * u, -limit, limit), 5, dt);
    const spin = f.toLocal(f.spin, this.#v), { x: ix, z: iz } = hull.inertia;
    const nose = 3 * DEG + 0.6 * this.#slope.ahead, bank = 0.6 * Math.atan(this.#lean / GRAVITY) + 0.5 * this.#slope.right;
    f.twist(ix * skim * (12 * (nose - f.pitch) - 5 * spin.x), 0, -iz * skim * (20 * (bank - f.roll) + 6 * spin.z));
  }

  #blow(f: RigidFrame): void {
    const { hull, engine } = this, { wind } = this.#sea;
    const v = this.#v;
    v.x = wind.x - f.velocity.x;
    v.y = 0;
    v.z = wind.z - f.velocity.z;
    f.toLocal(v, v);
    const ahead = windForce(engine.frontArea) * v.z * Math.abs(v.z), across = windForce(engine.sideArea) * v.x * Math.abs(v.x);
    // Presses above the waterline and a little ahead of the middle: an idle boat turns its side to the wind.
    f.pushLocal(across, 0, ahead, f.point(0, hull.freeboard * 0.8, hull.centre.z - 0.04 * hull.length, this.#at));
  }

  /** Shallow water: the keel rests on the bed and rubs. Land itself is the business of the colliders. */
  #touchBed(f: RigidFrame): void {
    const { hull } = this, { mass, length, draft } = hull;
    this.aground = false;
    for (let i = -1; i <= 1; i++) {
      const p = f.point(0, -draft, i * 0.4 * length, this.#at), bed = this.#sea.depthAt(p.x, p.z);
      if (bed <= 0) continue;
      const press = -bed + 0.05 - p.y;
      if (press <= 0) continue;
      this.aground = true;
      const v = f.velocityAt(p, this.#v), load = (mass * GRAVITY) / 3;
      const up = clamp((load * press) / (0.25 * draft) - 2 * mass * v.y, 0, 3 * load);
      const speed = Math.hypot(v.x, v.z), rub = (0.8 * up) / Math.max(speed, 0.25);
      f.push(-v.x * rub, up, -v.z * rub, p);
    }
  }

  /** Cabin and high sides bring a boat back from a deep heel; from its back a small one can be rocked upright at the helm. */
  #right(f: RigidFrame, helm: Helm, dt: number): void {
    const { hull } = this, { mass, beam, inertia } = hull, heel = Math.abs(f.roll), side = f.right.y < 0 ? 1 : -1;
    this.capsized = f.up.y < 0.15;
    this.#upsideDown = this.capsized ? this.#upsideDown + dt : 0;
    const reserve = smoothstep(20 * DEG, 45 * DEG, heel) * (1 - smoothstep(100 * DEG, 125 * DEG, heel)) * (1 - this.flood);
    f.twist(0, 0, side * mass * GRAVITY * 0.14 * beam * reserve * this.wet);
    if (this.#upsideDown < 1.5 || mass > 6000 || !helm.running) return;
    const spin = f.toLocal(f.spin, this.#v);
    f.twist(0, 0, inertia.z * (side * 5 - 1.5 * spin.z));
  }
}
