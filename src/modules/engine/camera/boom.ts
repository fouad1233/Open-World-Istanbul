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
/** Seconds the view waits before it moves out again. */
const PATIENCE = 0.22;
const OUT = 4.5, IN = 11;

export interface Surroundings {
  /** The body looked at never blocks the view. */
  ignore: EntityRef | null;
  /** Walls of the ferry or the train the player stands in do. */
  carrier: EntityRef | null;
  /** In a tunnel the terrain is overhead. */
  underground: boolean;
}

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
  #around: Surroundings = { ignore: null, carrier: null, underground: false };
  #groups = 0;
  #calm = 0;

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

  around(s: Surroundings): void {
    this.#around = s;
    let mask = 0;
    for (const l of SOLID) if (l !== 'terrain' || !s.underground) mask |= this.#physics.groups(l) >>> 16;
    this.#groups = ((0xffff << 16) | mask) >>> 0;
  }

  readonly #blocks = (c: RAPIER.Collider): boolean => {
    const owner = this.#physics.ownerOf(c), { ignore, carrier } = this.#around;
    if (!owner) return true;
    if (owner === ignore) return false;
    return owner === carrier || (owner.kind === 'vehicle' && owner.radius > BIG);
  };

  /** Free share 0..1 of the way from a along (dx, dy, dz). */
  #sweep(ball: RAPIER.Ball, a: Readonly<Point3>, dx: number, dy: number, dz: number): number {
    [this.#way.x, this.#way.y, this.#way.z] = [dx, dy, dz];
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
    Object.assign(this.#ray.origin, { x: pivot.x + back.x * from + sx, y: pivot.y + back.y * from, z: pivot.z + back.z * from + sz });
    Object.assign(this.#ray.dir, { x: back.x, y: back.y, z: back.z });
    return this.#physics.world.castRay(this.#ray, to - from, true, this.#physics.rapier.QueryFilterFlags.EXCLUDE_SENSORS, this.#groups, undefined, undefined, this.#blocks) === null;
  }

  /** Moves `to` back towards `from` until nothing is between them. `from` lies inside the body, where it is always free. */
  pull(from: Readonly<Point3>, to: Vector3): boolean {
    const t = this.#sweep(this.#ball, from, to.x - from.x, to.y - from.y, to.z - from.z);
    if (t >= 1) return false;
    to.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t);
    return true;
  }

  /** Length of the stick from `pivot` along the unit vector `back`, at most `wish`. */
  solve(pivot: Readonly<Point3>, back: Readonly<Point3>, wish: number, dt: number): number {
    const hard = this.#free(this.#ball, pivot, back, wish);
    // A wider ball sees the wall coming, so the view starts to move in before it has to.
    const target = hard < wish ? hard : Math.max(wish * 0.72, this.#free(this.#wide, pivot, back, wish));
    this.#calm = target > this.reach + 0.02 ? this.#calm + dt : 0;
    if (target < this.reach) this.reach = damp(this.reach, target, IN, dt);
    else if (this.#calm > PATIENCE || this.reach === 0) this.reach = this.reach === 0 ? target : damp(this.reach, target, OUT, dt);
    return (this.reach = Math.min(this.reach, hard));
  }

  /** After a cut: no memory. */
  reset(): void {
    this.reach = 0;
    this.#calm = 0;
  }

  #free(ball: RAPIER.Ball, pivot: Readonly<Point3>, back: Readonly<Point3>, wish: number): number {
    const first = wish * this.#sweep(ball, pivot, back.x * wish, back.y * wish, back.z * wish);
    if (first >= wish || first < 0.8) return first;
    // Slim? Then both sides are open, and behind it there is room.
    const l = Math.hypot(back.x, back.z) || 1, side = (ball.radius + SLIM) / l, sx = back.z * side, sz = -back.x * side, end = first + ball.radius + 0.7;
    if (!this.#clear(pivot, back, sx, sz, first * 0.5, end) || !this.#clear(pivot, back, -sx, -sz, first * 0.5, end)) return first;
    const skip = first + 2 * ball.radius + 0.35, at = this.#at;
    if (skip >= wish) return first;
    [at.x, at.y, at.z] = [pivot.x + back.x * skip, pivot.y + back.y * skip, pivot.z + back.z * skip];
    if (!this.#isFree(ball, at)) return first;
    const rest = wish - skip, second = skip + rest * this.#sweep(ball, at, back.x * rest, back.y * rest, back.z * rest);
    // The walls of a house may be a hollow shell; the map knows better.
    const world = this.#world();
    if (world && (world.isInsideBuilding(at.x, at.z) || world.isInsideBuilding(pivot.x + back.x * second, pivot.z + back.z * second))) return first;
    return second;
  }
}
