import RAPIER from '@dimforge/rapier3d-compat';
import type { ContactEvent, EntityRef, Point3, Vec3 } from '@contracts';
import type { RunOver } from './run-over.ts';

/** A contact is reported when it changes the speed of the body by this many m/s within one step: hits, not resting. */
const HIT_SPEED = 0.4;

interface Hit {
  a: RAPIER.Collider;
  b: RAPIER.Collider;
  impulse: number;
  /** Strongest single collider pair so far; the reported point comes from it. */
  peak: number;
  x: number;
  y: number;
  z: number;
}

/** Collects Rapier's force events of one step into one `ContactEvent` per pair of things. */
export class ContactHub {
  readonly #queue = new RAPIER.EventQueue(true);
  readonly #handlers = new Set<(contact: ContactEvent) => void>();
  readonly #hits = new Map<string, Hit>();
  readonly #ownerOf: (collider: RAPIER.Collider) => EntityRef | null;
  readonly #report: (error: unknown) => void;
  readonly #runOver: RunOver;
  #point: Point3 = { x: 0, y: 0, z: 0 };

  constructor(ownerOf: (collider: RAPIER.Collider) => EntityRef | null, runOver: RunOver, report: (error: unknown) => void) {
    this.#ownerOf = ownerOf;
    this.#runOver = runOver;
    this.#report = report;
  }

  get queue(): RAPIER.EventQueue {
    return this.#queue;
  }

  on(handler: (contact: ContactEvent) => void): () => void {
    this.#handlers.add(handler);
    return () => void this.#handlers.delete(handler);
  }

  /** Call once all colliders and the mass of the body are set. */
  watch(body: RAPIER.RigidBody, dt: number): void {
    const force = Math.max(1, (body.mass() * HIT_SPEED) / dt);
    for (let i = 0; i < body.numColliders(); i++) {
      const c = body.collider(i);
      c.setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS);
      c.setContactForceEventThreshold(force);
    }
  }

  /** Reads the events of the step that just ended, then calls the handlers; those may add and remove bodies. */
  dispatch(world: RAPIER.World, dt: number, isVehicle: (c: RAPIER.Collider) => boolean): void {
    if (!this.#handlers.size) {
      this.#queue.clear();
      return;
    }
    this.#queue.drainContactForceEvents((e) => {
      const c1 = world.getCollider(e.collider1()), c2 = world.getCollider(e.collider2());
      if (c1 && c2) this.#add(world, c1, c2, e.totalForceMagnitude() * dt);
    });
    this.#queue.drainCollisionEvents((h1, h2, started) => {
      const c1 = world.getCollider(h1), c2 = world.getCollider(h2), hit = started && c1 && c2 ? this.#runOver.hit(world, c1, c2, isVehicle) : null;
      if (hit) this.#hits.set(`run-over ${h1} ${h2}`, { a: c1, b: c2, impulse: hit.impulse, peak: hit.impulse, x: hit.point[0], y: hit.point[1], z: hit.point[2] });
    });
    if (!this.#hits.size) return;
    const events = [...this.#hits.values()].map((h): ContactEvent => {
      const a = this.#ownerOf(h.a), b = this.#ownerOf(h.b), point: Vec3 = [h.x, h.y, h.z];
      return a ? { a, b, point, impulse: h.impulse } : { a: b, b: a, point, impulse: h.impulse };
    });
    this.#hits.clear();
    for (const event of events) {
      for (const handler of this.#handlers) {
        try {
          handler(event);
        } catch (error) {
          this.#report(error);
        }
      }
    }
  }

  #add(world: RAPIER.World, a: RAPIER.Collider, b: RAPIER.Collider, impulse: number): void {
    const ka = this.#key(a), kb = this.#key(b);
    if (ka === kb) return;
    const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    let hit = this.#hits.get(key);
    if (!hit) this.#hits.set(key, (hit = { a, b, impulse: 0, peak: 0, x: 0, y: 0, z: 0 }));
    hit.impulse += impulse;
    if (impulse <= hit.peak) return;
    hit.peak = impulse;
    // Middle of the contact patch; the body's position when the pair has separated again within the step.
    let n = 0, x = 0, y = 0, z = 0;
    world.contactPair(a, b, (manifold) => {
      for (let i = 0; i < manifold.numSolverContacts(); i++) {
        const p = manifold.solverContactPoint(i, this.#point);
        if (!p) continue;
        n++;
        x += p.x;
        y += p.y;
        z += p.z;
      }
    });
    if (n) [hit.x, hit.y, hit.z] = [x / n, y / n, z / n];
    else {
      const p = (a.parent()?.isDynamic() ? a : b).translation(this.#point);
      [hit.x, hit.y, hit.z] = [p.x, p.y, p.z];
    }
  }

  /** Same key for everything that counts as one thing: an entity, a loose body, or the static world. */
  #key(c: RAPIER.Collider): string {
    const owner = this.#ownerOf(c);
    if (owner) return `e${owner.id}`;
    const body = c.parent();
    return body && !body.isFixed() ? `b${body.handle}` : 's';
  }

  dispose(): void {
    this.#handlers.clear();
    this.#hits.clear();
    this.#queue.free();
  }
}
