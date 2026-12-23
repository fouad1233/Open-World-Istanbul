import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsService, Point3 } from '@contracts';

type Rapier = typeof RAPIER;
type Accept = (collider: RAPIER.Collider) => boolean;

export interface CastHit {
  /** 0..1 share of the way that is free. */
  t: number;
  /** World-space, away from what was hit. */
  nx: number;
  ny: number;
  nz: number;
  /** Touched point on the surface. */
  x: number;
  y: number;
  z: number;
  collider: RAPIER.Collider;
}

const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };

/** Questions about the surroundings of one body: the same filter for all of them, no garbage of our own. */
export class Probe {
  readonly physics: PhysicsService;
  readonly body: RAPIER.RigidBody;
  /** Leaves out what the body does not feel at the moment. */
  accept: Accept = () => true;
  readonly #from: Point3 = { x: 0, y: 0, z: 0 };
  readonly #way: Point3 = { x: 0, y: 0, z: 0 };
  readonly #ray: RAPIER.Ray;
  readonly #hit = {} as CastHit;
  readonly #touching: RAPIER.Collider[] = [];

  constructor(physics: PhysicsService, body: RAPIER.RigidBody) {
    this.physics = physics;
    this.body = body;
    this.#ray = new physics.rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  }

  get rapier(): Rapier {
    return this.physics.rapier;
  }

  get #flags(): RAPIER.QueryFilterFlags {
    return this.rapier.QueryFilterFlags.EXCLUDE_SENSORS;
  }

  /** Moves a shape along (dx, dy, dz) and stops `skin` metres before the first thing it would run into. The result is reused. */
  cast(shape: RAPIER.Shape, x: number, y: number, z: number, dx: number, dy: number, dz: number, skin: number): CastHit | null {
    const { x: fx } = Object.assign(this.#from, { x, y, z });
    [this.#way.x, this.#way.y, this.#way.z] = [dx, dy, dz];
    const h = this.physics.world.castShape(this.#from, UPRIGHT, this.#way, shape, skin, 1, false, this.#flags, this.physics.groupsOf(this.body), undefined, this.body, this.accept);
    if (!h || !Number.isFinite(fx)) return null;
    const out = this.#hit;
    out.t = h.time_of_impact;
    [out.nx, out.ny, out.nz] = [h.normal1.x, h.normal1.y, h.normal1.z];
    [out.x, out.y, out.z] = [h.witness1.x, h.witness1.y, h.witness1.z];
    out.collider = h.collider;
    return out;
  }

  /** Straight down; null when nothing is there. */
  rayDown(x: number, y: number, z: number, length: number): { y: number; ny: number; nx: number; nz: number } | null {
    Object.assign(this.#ray.origin, { x, y, z });
    const h = this.physics.world.castRayAndGetNormal(this.#ray, length, true, this.#flags, this.physics.groupsOf(this.body), undefined, this.body, this.accept);
    return h ? { y: y - h.timeOfImpact, nx: h.normal.x, ny: h.normal.y, nz: h.normal.z } : null;
  }

  isFree(shape: RAPIER.Shape, x: number, y: number, z: number): boolean {
    let free = true;
    this.physics.world.intersectionsWithShape(Object.assign(this.#from, { x, y, z }), UPRIGHT, shape, () => (free = false), this.#flags, this.physics.groupsOf(this.body), undefined, this.body, this.accept);
    return free;
  }

  /** Calls `push` with the way out of everything the shape is stuck in; `at` may change while it runs. */
  resolve(shape: RAPIER.Shape, at: Point3, push: (nx: number, ny: number, nz: number, depth: number, collider: RAPIER.Collider) => void): boolean {
    const list = this.#touching;
    list.length = 0;
    this.physics.world.intersectionsWithShape(at, UPRIGHT, shape, (c) => {
      list.push(c);
      return true;
    }, this.#flags, this.physics.groupsOf(this.body), undefined, this.body, this.accept);
    for (const c of list) {
      const contact = c.contactShape(shape, at, UPRIGHT, 0);
      if (contact && contact.distance < 0) push(contact.normal1.x, contact.normal1.y, contact.normal1.z, -contact.distance, c);
    }
    return list.length > 0;
  }
}
