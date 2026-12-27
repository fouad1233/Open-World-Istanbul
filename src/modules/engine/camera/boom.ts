import type RAPIER from '@dimforge/rapier3d-compat';
import type { Vector3 } from 'three/webgpu';
import type { EntityRef, PhysicsLayer, PhysicsService, Point3, WorldService } from '@contracts';
import { damp } from '@core';

const SOLID: readonly PhysicsLayer[] = ['terrain', 'static', 'tunnel', 'vehicle'];
const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };
/** Vehicles with a smaller radius drive through the view instead of making it jump. */
const BIG = 4.5;
/** A pole, a trunk, a street lamp: nothing within this distance beside the ball. */
const SLIM = 0.34;
/** Ships and trains: in the chase view only they pull the camera in; over everything smaller it looks. Metres of radius. */
export const HUGE = 9;
/** Metres kept between the line of sight and a roof below it, and the height from which roofs are looked for. */
const HEADROOM = 0.35, FROM = 5;
/** Seconds the view waits before it moves out again. */
const PATIENCE = 0.22;
const OUT = 4.5, IN = 11;
/** Metres kept between the pivot and a wall: a ball that touches one would count as stuck in it. */
const GAP = 0.02;

/**
 * The stick between the player and the camera. A ball as big as the front of the view is moved along it, so the picture
 * never cuts into a wall. It gets shorter at once and longer slowly; slim things are passed instead of pulling the view in.
 */
export class Boom {
  /** Length right now. */
  reach = 0;
  readonly #physics: PhysicsService;
  readonly #world: () => WorldService | undefined;
  readonly #ball: RAPIER.Ball;
  readonly #wide: RAPIER.Ball;
  readonly #ray: RAPIER.Ray;
  readonly #way: Point3 = { x: 0, y: 0, z: 0 };
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  #ignore: EntityRef | null = null;
  #carrier: EntityRef | null = null;
  #groups = 0;
  #calm = 0;
  #fresh = true;
  #big = BIG;
  #glide = Infinity;

  constructor(physics: PhysicsService, world: () => WorldService | undefined) {
    this.#physics = physics;
    this.#world = world;
    const { Ball, Ray } = physics.rapier;
    this.#ball = new Ball(0.2);
    this.#wide = new Ball(0.42);
    this.#ray = new Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  }

  /** Radius that covers the corners of the near plane. */
  set radius(r: number) {
    this.#ball.radius = r;
    this.#wide.radius = r + 0.22;
  }

  get radius(): number {
    return this.#ball.radius;
  }

  /**
   * What counts as a wall. `ignore`: the body looked at. `carrier`: the ferry or train the player stands in, whose walls do count.
   * `underground`: in a tunnel the terrain is overhead and must not.
   */
  around(ignore: EntityRef | null, carrier: EntityRef | null, underground: boolean, big = BIG, glide = Infinity): void {
    this.#big = big;
    this.#glide = glide;
    this.#ignore = ignore;
    this.#carrier = carrier;
    let mask = 0;
    for (const l of SOLID) if (l !== 'terrain' || !underground) mask |= this.#physics.groups(l) >>> 16;
    this.#groups = ((0xffff << 16) | mask) >>> 0;
  }

  readonly #blocks = (c: RAPIER.Collider): boolean => {
    const owner = this.#physics.ownerOf(c);
    if (!owner) return true;
    if (owner === this.#ignore) return false;
    return owner === this.#carrier || (owner.kind === 'vehicle' && owner.radius > this.#big);
  };

  /** Free share 0..1 of the way from a along (dx, dy, dz). */
  #sweep(ball: RAPIER.Ball, a: Readonly<Point3>, dx: number, dy: number, dz: number): number {
    this.#way.x = dx;
    this.#way.y = dy;
    this.#way.z = dz;
    const { world, rapier } = this.#physics;
    const h = world.castShape(a, UPRIGHT, this.#way, ball, 0, 1, true, rapier.QueryFilterFlags.EXCLUDE_SENSORS, this.#groups, undefined, undefined, this.#blocks);
    return h ? h.time_of_impact : 1;
  }

  #isFree(ball: RAPIER.Ball, at: Readonly<Point3>): boolean {
    let free = true;
    const { world, rapier } = this.#physics;
    world.intersectionsWithShape(at, UPRIGHT, ball, () => (free = false), rapier.QueryFilterFlags.EXCLUDE_SENSORS, this.#groups, undefined, undefined, this.#blocks);
    return free;
  }

  /** A line beside the way, shifted by (sx, sz), between two distances. */
  #clear(pivot: Readonly<Point3>, back: Readonly<Point3>, sx: number, sz: number, from: number, to: number): boolean {
    const { origin, dir } = this.#ray;
    origin.x = pivot.x + back.x * from + sx;
    origin.y = pivot.y + back.y * from;
    origin.z = pivot.z + back.z * from + sz;
    dir.x = back.x;
    dir.y = back.y;
    dir.z = back.z;
    return this.#physics.world.castRay(this.#ray, to - from, true, this.#physics.rapier.QueryFilterFlags.EXCLUDE_SENSORS, this.#groups, undefined, undefined, this.#blocks) === null;
  }

  /** Moves `to` back towards `from` until nothing is between them. `from` lies inside the body, where it is always free. */
  pull(from: Readonly<Point3>, to: Vector3): boolean {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, length = Math.hypot(dx, dy, dz);
    if (length < 1e-4) return false;
    // Looks a little further than it goes.
    const far = 1 + GAP / length, free = this.#sweep(this.#ball, from, dx * far, dy * far, dz * far);
    if (free >= 1) return false;
    const t = Math.max(0, free * far - GAP / length);
    to.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t);
    return true;
  }

  /** Length of the stick from `pivot` along the unit vector `back`, at most `wish`. */
  solve(pivot: Readonly<Point3>, back: Readonly<Point3>, wish: number, dt: number): number {
    const before = this.reach, fresh = this.#fresh;
    const hard = this.#free(this.#ball, pivot, back, wish);
    // A wider ball sees the wall coming, so the view starts to move in before it has to.
    const target = hard < wish ? hard : Math.max(wish * 0.72, this.#free(this.#wide, pivot, back, wish));
    this.#calm = target > this.reach + 0.02 ? this.#calm + dt : 0;
    if (this.#fresh) this.reach = target;
    else if (target < this.reach) this.reach = damp(this.reach, target, IN, dt);
    else if (this.#calm > PATIENCE) this.reach = damp(this.reach, target, OUT, dt);
    this.#fresh = false;
    // With a `glide` the view never jumps in: a slim thing that was passed a moment ago may count again the next.
    const short = Math.min(this.reach, hard);
    return (this.reach = fresh ? short : Math.max(short, before - this.#glide * dt));
  }

  /** Metres the camera at `at` has to rise so that the roofs of vehicles behind the pivot stay below its view. */
  over(pivot: Readonly<Point3>, at: Readonly<Point3>): number {
    return Math.max(this.#roof(pivot, at, 1), this.#roof(pivot, at, 0.75), this.#roof(pivot, at, 0.5));
  }

  #roof(pivot: Readonly<Point3>, at: Readonly<Point3>, t: number): number {
    const { origin, dir } = this.#ray, sight = pivot.y + (at.y - pivot.y) * t;
    origin.x = pivot.x + (at.x - pivot.x) * t;
    origin.y = sight + FROM;
    origin.z = pivot.z + (at.z - pivot.z) * t;
    dir.x = dir.z = 0;
    dir.y = -1;
    const h = this.#physics.world.castRay(this.#ray, FROM + HEADROOM, true, this.#physics.rapier.QueryFilterFlags.EXCLUDE_SENSORS, this.#groups, undefined, undefined, this.#roofs);
    return h ? (FROM + HEADROOM - h.timeOfImpact) / t : 0;
  }

  readonly #roofs = (c: RAPIER.Collider): boolean => {
    const owner = this.#physics.ownerOf(c);
    return owner !== null && owner !== this.#ignore && owner.kind === 'vehicle' && owner.radius <= this.#big;
  };

  /** After a cut: no memory. */
  reset(): void {
    this.reach = 0;
    this.#calm = 0;
    this.#fresh = true;
  }

  #free(ball: RAPIER.Ball, pivot: Readonly<Point3>, back: Readonly<Point3>, wish: number): number {
    const first = wish * this.#sweep(ball, pivot, back.x * wish, back.y * wish, back.z * wish);
    if (first >= wish || first < 0.8) return first;
    // Slim? Then both sides are open, and behind it there is room.
    const l = Math.hypot(back.x, back.z) || 1, side = (ball.radius + SLIM) / l, sx = back.z * side, sz = -back.x * side, end = first + ball.radius + 0.7;
    if (!this.#clear(pivot, back, sx, sz, first * 0.5, end) || !this.#clear(pivot, back, -sx, -sz, first * 0.5, end)) return first;
    const skip = first + 2 * ball.radius + 0.35, at = this.#at;
    if (skip >= wish) return first;
    at.x = pivot.x + back.x * skip;
    at.y = pivot.y + back.y * skip;
    at.z = pivot.z + back.z * skip;
    if (!this.#isFree(ball, at)) return first;
    const rest = wish - skip, second = skip + rest * this.#sweep(ball, at, back.x * rest, back.y * rest, back.z * rest);
    // The walls of a house may be a hollow shell; the map knows better.
    const world = this.#world();
    if (world && (world.isInsideBuilding(at.x, at.z) || world.isInsideBuilding(pivot.x + back.x * second, pivot.z + back.z * second))) return first;
    return second;
  }
}
