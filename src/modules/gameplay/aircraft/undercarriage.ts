import type RAPIER from '@dimforge/rapier3d-compat';
import type { Point3, SurfaceType, WheelDef } from '@contracts';
import { clamp, lerp, smoothstep } from '@core/math/index.ts';
import { set, type RigidFrame } from './rigid-frame.ts';
import type { Sky } from './sky.ts';

const GRAVITY = 9.81;
/** Sink rate that the legs take without harm, m/s, and the one that breaks them. */
const FIRM = 2.8;
const BREAKS = 5.5;
const SOFT_GROUND = new Set<SurfaceType>(['grass', 'dirt', 'sand']);

export interface Leg {
  readonly def: WheelDef;
  /** Newtons at rest. */
  readonly load: number;
  /** Metres the leg gives way under that load, and newtons per metre. */
  readonly sag: number;
  readonly stiffness: number;
  /** Compression now: 0 = as in the model, positive = pressed in. */
  lift: number;
  spin: number;
  touching: boolean;
}

/** Wheels as springs on rays: weight, tyres, brakes and nose wheel of an aircraft on the ground. */
export class Undercarriage {
  readonly legs: Leg[];
  /** Share of the weight on the wheels, 0..1 and more. */
  load = 0;
  broken = false;
  /** Sink rate of the last touch that was too hard, m/s; whoever reads it sets it back to 0. */
  impact = 0;
  readonly #weight: number;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };
  readonly #down: Point3 = { x: 0, y: -1, z: 0 };
  readonly #centreZ: number;
  #ground: SurfaceType = 'asphalt';

  constructor(wheels: readonly WheelDef[], mass: number, centreZ: number) {
    this.#weight = mass * GRAVITY;
    this.#centreZ = centreZ;
    // Balance about the centre of mass: the wheels in front and those behind share the weight by their distance.
    const arm = (front: boolean) => {
      const zs = wheels.map((w) => w.position[2] - centreZ).filter((z) => z < 0 === front);
      return { n: zs.length, z: zs.reduce((a, z) => a + z, 0) / (zs.length || 1) };
    };
    const a = arm(true), b = arm(false), span = b.z - a.z || 1;
    this.legs = wheels.map((def) => {
      const front = def.position[2] - centreZ < 0, own = front ? a : b, share = a.n && b.n ? (front ? b.z : -a.z) / span : 1;
      const sag = clamp(def.radius * 0.45, 0.08, 0.45), load = Math.max(0.03, share / own.n) * this.#weight;
      // The nose leg carries little at rest but has to catch the whole nose when the brakes bite.
      return { def, load, sag, stiffness: Math.max(load, 0.35 * this.#weight) / sag, lift: 0, spin: 0, touching: false };
    });
  }

  /** `steer` -1..1 to the right, `brake` 0..1. */
  push(f: RigidFrame, sky: Sky, self: RAPIER.RigidBody, steer: number, brake: number, dt: number): void {
    this.load = 0;
    if (this.broken) return;
    set(this.#down, -f.up.x, -f.up.y, -f.up.z);
    const speed = Math.hypot(f.velocity.x, f.velocity.z), turn = -steer * lerp(0.75, 0.05, smoothstep(3, 24, speed));
    this.#ground = sky.ground(f.origin.x, f.origin.z);
    const soft = SOFT_GROUND.has(this.#ground), rolling = soft ? 0.055 : 0.018, grip = soft ? 0.5 : 0.8;
    for (const leg of this.legs) {
      const { def, sag, load, stiffness } = leg, [x, y, z] = def.position, reach = def.radius + sag, above = 0.8;
      const d = sky.ray(f.point(x, y + above, z, this.#at), this.#down, above + reach, self) - above;
      const was = leg.touching;
      leg.touching = d < reach;
      if (!leg.touching) {
        leg.lift = -sag;
        leg.spin *= 1 - 0.3 * dt;
        continue;
      }
      leg.lift = def.radius - d;
      const p = f.point(x, y - def.radius, z, this.#at), v = f.velocityAt(p, this.#v), n = sky.normal;
      const sink = -(v.x * n.x + v.y * n.y + v.z * n.z);
      // The small wheel carries little and drops by itself once the main wheels stand: it may hit twice as fast.
      const hit = leg.def.steer ? 0.5 * sink : sink;
      if (!was && hit > FIRM) this.impact = Math.max(this.impact, hit);
      if (hit > BREAKS && !was) this.broken = true;
      // Straight spring with a hard stop at the end of its way.
      const stop = Math.max(0, leg.lift / sag - 1.6), damping = 1.1 * Math.sqrt((stiffness * load) / GRAVITY);
      const force = clamp(load + stiffness * (leg.lift + 9 * sag * stop * stop) + damping * sink, 0, 9 * stiffness * sag);
      this.load += force / this.#weight;

      // A wheel at the tail has to turn the other way to swing the nose to the same side.
      const angle = z > this.#centreZ ? -turn : turn, c = def.steer ? Math.cos(angle) : 1, s = def.steer ? Math.sin(angle) : 0;
      // Rolling direction and its right hand, both turned with the wheel.
      const fx = -f.back.x * c - f.right.x * s, fz = -f.back.z * c - f.right.z * s, l = Math.hypot(fx, fz) || 1;
      const ahead = (v.x * fx + v.z * fz) / l, across = (-v.x * fz + v.z * fx) / l;
      const stopping = rolling + (def.steer ? 0 : 0.36 * brake), hold = force / GRAVITY / 0.05;
      const drag = clamp(-ahead * hold, -stopping * force, stopping * force), side = clamp(-across * hold, -grip * force, grip * force);
      f.push(n.x * force + (fx * drag - fz * side) / l, n.y * force, n.z * force + (fz * drag + fx * side) / l, p);
      leg.spin = ahead / def.radius;
    }
  }
}
