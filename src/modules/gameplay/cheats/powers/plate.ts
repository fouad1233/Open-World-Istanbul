import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsService, Point3 } from '@contracts';

const THICK = 0.5;

/**
 * An invisible moving floor. Feet and wheels stand on it like on the deck of a ferry and are carried along; it pushes nothing.
 * Players and cars are moved this way because both already know how to ride on something, and nobody has to open them up for a cheat.
 */
export class Plate {
  readonly body: RAPIER.RigidBody;
  readonly #physics: PhysicsService;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  #on = true;

  constructor(physics: PhysicsService, half: number) {
    this.#physics = physics;
    this.body = physics.createBody(physics.rapier.RigidBodyDesc.kinematicPositionBased(), [
      { shape: 'box', center: [0, -THICK / 2, 0], halfExtents: [half, THICK / 2, half] },
    ], { layer: 'static' });
    // Seen by rays and shape casts, but without any force on what touches it.
    this.body.collider(0).setSolverGroups(0);
    this.on = false;
  }

  get on(): boolean {
    return this.#on;
  }

  set on(on: boolean) {
    if (on === this.#on) return;
    this.#on = on;
    this.body.collider(0).setEnabled(on);
    // Queries see the new state only after the next physics step; out of reach is out of reach at once.
    if (!on) this.put(this.#at.x, this.#at.y - 100, this.#at.z);
  }

  /** Puts the upper side here without carrying anybody. `slope` = ground normal. */
  put(x: number, y: number, z: number, slope?: Readonly<Point3>): void {
    Object.assign(this.#at, { x, y, z });
    this.body.setTranslation(this.#at, false);
    if (slope) {
      // Shortest turn from straight up to the normal.
      const w = Math.sqrt((1 + slope.y) / 2), k = 1 / (2 * w);
      this.body.setRotation({ x: slope.z * k, y: 0, z: -slope.x * k, w }, false);
    } else this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, false);
    this.#physics.world.propagateModifiedBodyPositionsToColliders();
  }

  get at(): Readonly<Point3> {
    return this.#at;
  }

  /** Moves during the coming physics step and takes along what stands on it. */
  carry(dx: number, dy: number, dz: number): void {
    const at = this.#at;
    at.x += dx;
    at.y += dy;
    at.z += dz;
    this.body.setNextKinematicTranslation(at);
  }

  dispose(): void {
    this.#physics.removeBody(this.body);
  }
}
