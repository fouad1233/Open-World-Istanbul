import RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsLayer, Point3, Vec3 } from '@contracts';

interface Listed {
  readonly body: RAPIER.RigidBody;
  readonly layer: PhysicsLayer;
}

/** A person stops a car that rolls at a speed between these two (m/s). Faster ones drive through, standing ones cannot be pushed away. */
const ROLLING = 0.3;
const FAST = 2;
/** Assumed weight of a walking person: kinematic bodies have none. */
const PERSON_MASS = 80;
const MIN_SPEED = 1;

/**
 * Vehicles against walking people. A walking person is a kinematic body, which Rapier treats as infinitely heavy:
 * a car would stop dead at a pedestrian, a pedestrian would shove parked cars aside, and a traffic car (kinematic
 * too) would not notice him at all. Here the car keeps its speed, and the first touch becomes a contact with the
 * push the person receives.
 */
export class RunOver {
  readonly hooks: RAPIER.PhysicsHooks = {
    filterContactPair: (_c1, _c2, b1, b2) =>
      (this.#people.has(b1) && this.#loose.has(b2)) || (this.#people.has(b2) && this.#loose.has(b1)) ? RAPIER.SolverFlags.EMPTY : RAPIER.SolverFlags.COMPUTE_IMPULSE,
    filterIntersectionPair: () => true,
  };

  readonly #people = new Set<number>();
  /** Vehicles that do not feel people during this step. */
  readonly #loose = new Set<number>();
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };
  readonly #n: Point3 = { x: 0, y: 0, z: 0 };

  /** Before a step. The hooks cannot ask the world anything while it is stepping. */
  prepare(bodies: readonly Listed[]): void {
    this.#people.clear();
    this.#loose.clear();
    for (const { body, layer } of bodies) if (layer === 'character' && body.isKinematic()) this.#people.add(body.handle);
    if (!this.#people.size) return;
    for (const { body, layer } of bodies) {
      if (layer !== 'vehicle' || !body.isDynamic()) continue;
      const v = body.linvel(this.#v), speed2 = v.x * v.x + v.y * v.y + v.z * v.z;
      if (speed2 > FAST * FAST || speed2 < ROLLING * ROLLING) this.#loose.add(body.handle);
    }
  }

  /** Makes a character collider take part. */
  watch(collider: RAPIER.Collider): void {
    collider.setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS | RAPIER.ActiveEvents.COLLISION_EVENTS);
    collider.setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS);
    collider.setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.DEFAULT | RAPIER.ActiveCollisionTypes.KINEMATIC_KINEMATIC);
  }

  /** Push of a vehicle that has just touched a person, or null when it is anything else or too slow. */
  hit(world: RAPIER.World, c1: RAPIER.Collider, c2: RAPIER.Collider, isVehicle: (c: RAPIER.Collider) => boolean): { impulse: number; point: Vec3 } | null {
    const b1 = c1.parent(), b2 = c2.parent();
    if (!b1 || !b2) return null;
    const flip = this.#people.has(b1.handle), car = flip ? b2 : b1, person = flip ? b1 : b2;
    if (!this.#people.has(person.handle) || !isVehicle(flip ? c2 : c1)) return null;

    // Unit vector from the car to the person; vertical when somebody lands on the roof.
    const n = this.#n, at = person.translation(), from = car.translation();
    [n.x, n.y, n.z] = [at.x - from.x, 0, at.z - from.z];
    world.contactPair(flip ? c2 : c1, flip ? c1 : c2, (manifold, flipped) => {
      manifold.normal(n);
      if (flipped) [n.x, n.y, n.z] = [-n.x, -n.y, -n.z];
    });
    const l = Math.hypot(n.x, n.y, n.z) || 1, v = car.linvel(this.#v), push = (v.x * n.x + v.y * n.y + v.z * n.z) / l;
    const w = person.linvel(this.#v), away = (w.x * n.x + w.y * n.y + w.z * n.z) / l;
    // Running into a parked car does not count, running away from a car helps.
    const speed = Math.min(push, push - away);
    return speed > MIN_SPEED ? { impulse: speed * PERSON_MASS, point: [at.x, at.y, at.z] } : null;
  }
}
