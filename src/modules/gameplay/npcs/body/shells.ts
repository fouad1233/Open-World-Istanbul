import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsService } from '@contracts';
import type { Person } from './person.ts';

const MOST = 26, REACH = 45;

/**
 * Cylinders around the nearest people, so that shots and views hit them. They push nothing: cars and the player ask the
 * `entities` service who is in the way and decide what a blow does.
 */
export class Shells {
  readonly #physics: PhysicsService;
  readonly #bodies = new Map<Person, RAPIER.RigidBody>();
  #wait = 0;

  constructor(physics: PhysicsService) {
    this.#physics = physics;
  }

  get count(): number {
    return this.#bodies.size;
  }

  /** Before the physics step. */
  update(dt: number, people: readonly Person[]): void {
    if ((this.#wait -= dt) <= 0) {
      this.#wait = 0.4;
      const near = people.filter((p) => p.alive && p.distance < REACH).sort((a, b) => a.distance - b.distance).slice(0, MOST), keep = new Set(near);
      for (const p of this.#bodies.keys()) if (!keep.has(p)) this.remove(p);
      for (const p of near) if (!this.#bodies.has(p)) this.#add(p);
    }
    for (const [p, body] of this.#bodies) body.setNextKinematicTranslation(p.position);
  }

  #add(p: Person): void {
    const { rapier } = this.#physics, h = p.handle.look.height, r = 0.26, { x, y, z } = p.position;
    const body = this.#physics.createBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z), [{ shape: 'cylinder', center: [0, h / 2, 0], radius: r, halfHeight: h / 2 }], { layer: 'character', owner: p });
    for (let i = 0; i < body.numColliders(); i++) body.collider(i).setSolverGroups(0);
    this.#bodies.set(p, body);
  }

  remove(p: Person): void {
    const body = this.#bodies.get(p);
    if (body) this.#physics.removeBody(body);
    this.#bodies.delete(p);
  }

  dispose(): void {
    for (const p of [...this.#bodies.keys()]) this.remove(p);
  }
}
