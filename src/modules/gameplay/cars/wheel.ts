import type RAPIER from '@dimforge/rapier3d-compat';
import type { Point3, SurfaceType } from '@contracts';
import type { WheelState } from '@contracts/ext/vehicles.ts';
import { clamp } from '@core';
import type { BodyFrame } from './frame.ts';
import type { CarSpec, WheelSpec } from './spec.ts';
import { roughness, SURFACES } from './surfaces.ts';
import type { TyreResult } from './tyre.ts';

/** What the wheels need from the world around them. */
export interface Road {
  readonly world: RAPIER.World;
  readonly rapier: typeof RAPIER;
  surface(at: Point3, collider: RAPIER.Collider): SurfaceType;
}

/** Second ray of a wheel, radii ahead of the hub: a round wheel starts to climb a kerb before its middle is there. */
const FEELER = 0.66;
/** Steeper than this it is a wall, not a road. */
const WALL = 0.42;

/** One wheel: finds the road, carries its share of the car and remembers how it turns. */
export class Wheel implements WheelState {
  readonly spec: WheelSpec;
  readonly result: TyreResult = { along: 0, across: 0, omega: 0, slip: 0 };
  spin = 0;
  omega = 0;
  steer = 0;
  lift = 0;
  grounded = false;
  load = 0;
  slip = 0;
  surface: SurfaceType = 'asphalt';
  readonly point: Point3 = { x: 0, y: 0, z: 0 };
  readonly normal: Point3 = { x: 0, y: 1, z: 0 };
  /** Speed of what the wheel stands on: a ferry, a lorry. */
  readonly ground: Point3 = { x: 0, y: 0, z: 0 };
  /** Metres the spring is pressed beyond its place at rest; `-droop` hanging free. */
  squeeze = 0;
  /** Newtons the tyre holds at a standstill by being twisted: a car on a slope does not creep. */
  readonly #twist = { along: 0, across: 0 };
  #surfaceIn = 0;

  constructor(spec: WheelSpec, index: number) {
    this.spec = spec;
    this.#surfaceIn = index;
  }

  reset(speed: number, droop: number): void {
    this.omega = speed / this.spec.def.radius;
    this.squeeze = this.lift = -droop;
    this.slip = this.load = this.#twist.along = this.#twist.across = 0;
    this.grounded = false;
  }

  /** Looks for the road below. `lead` = way it rolls (-1, 1) for a smooth ride over kerbs and stairs, 0 = one ray is enough. */
  probe(f: BodyFrame, spec: CarSpec, road: Road, ray: RAPIER.Ray, groups: number, lead: number): void {
    const { radius, position: hub } = this.spec.def, { up } = f;
    const above = spec.bump + radius * 0.9, reach = above + spec.droop + radius;
    ray.dir.x = -up.x;
    ray.dir.y = -up.y;
    ray.dir.z = -up.z;
    let best = -Infinity, found: RAPIER.RayColliderIntersection | null = null;
    for (let i = 0; i < (lead ? 2 : 1); i++) {
      const ahead = i * lead * FEELER * radius;
      f.toWorld(hub[0], hub[1] + above, hub[2] - ahead, ray.origin as Point3);
      const hit = road.world.castRayAndGetNormal(ray, reach, true, road.rapier.QueryFilterFlags.EXCLUDE_SENSORS, groups, undefined, f.body);
      if (!hit || hit.normal.y < WALL) continue;
      // Height of the hub over its place at rest when the round of the wheel touches here.
      const lift = above - hit.timeOfImpact + Math.sqrt(Math.max(0, radius * radius - ahead * ahead));
      if (lift <= best) continue;
      best = lift;
      found = hit;
    }
    this.grounded = best > -spec.droop;
    if (!found || !this.grounded) {
      this.grounded = false;
      this.squeeze = -spec.droop;
      return;
    }
    const p = this.point;
    // Under the hub, also when a feeler found the ground: a force in front of the axle would pitch the car.
    f.toWorld(hub[0], hub[1] - radius + best, hub[2], p);
    const n = found.normal;
    this.normal.x = n.x;
    this.normal.y = n.y;
    this.normal.z = n.z;
    if (--this.#surfaceIn < 0) {
      this.#surfaceIn = 5;
      this.surface = road.surface(p, found.collider);
    }
    const feel = SURFACES[this.surface];
    if (feel.bump) best += feel.bump * roughness(p.x, p.z, feel.pitch);
    this.squeeze = Math.min(best, spec.bump * 1.6 + 0.05);

    const body = found.collider.parent(), g = this.ground;
    if (!body || body.isFixed()) g.x = g.y = g.z = 0;
    else body.velocityAtPoint(p as RAPIER.Vector, g as RAPIER.Vector);
  }

  /** Newtons of spring and damper. `rising` = m/s of the hub towards the body. */
  carry(spec: CarSpec, rising: number, roll: number): number {
    if (!this.grounded) return (this.load = 0);
    const { spring, damper, mass } = this.spec, rest = mass * 9.81, c = this.squeeze;
    let force = c < 0 ? rest * (1 + c / spec.droop) : rest + spring * c;
    // A kerb presses the spring at once; the tyre takes the peak, so the car is not thrown into the air.
    if (rising < 0.5) force = Math.min(force, rest * 2.6);
    if (c > spec.bump) force += spring * 5 * (c - spec.bump);
    force += roll;
    force += clamp(damper * rising * (rising > 0 ? 0.8 : 1.15), -force, rest * 4);
    return (this.load = clamp(force, 0, rest * 9));
  }

  /** Static friction. Call after the tyre has rolled; `most` = newtons it can hold. */
  stick(along: number, across: number, most: number): void {
    const { result: r } = this, t = this.#twist;
    if (Math.abs(along) > 0.4 || Math.abs(across) > 0.4) {
      t.along = t.across = 0;
      return;
    }
    const keep = Math.abs(along) > 0.06 ? 0.94 : 1;
    t.along = this.omega === 0 ? t.along * keep + r.along * 0.12 : 0;
    t.across = t.across * keep + r.across * 0.12;
    const k = Math.min(1, most / (Math.hypot(t.along + r.along, t.across + r.across) || 1));
    t.along *= k;
    t.across *= k;
    r.along = r.along * k + t.along;
    r.across = r.across * k + t.across;
  }

  /** Turns the wheel and moves the hub for the picture. */
  advance(dt: number, spec: CarSpec): void {
    this.spin = (this.spin + this.omega * dt) % (Math.PI * 2);
    const target = clamp(this.squeeze, -spec.droop, spec.bump);
    // Falling out of its spring the wheel needs a moment.
    this.lift = target > this.lift ? target : Math.max(target, this.lift - 2.5 * dt);
  }
}
