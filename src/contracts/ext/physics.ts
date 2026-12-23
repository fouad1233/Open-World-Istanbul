/**
 * Additions of the `physics` module. In a tunnel the terrain is overhead and all around, so a body that drives in
 * must stop colliding with it: `setUnderground(body, true)` at the portal, `false` when it comes out.
 */
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsLayer } from '../physics.ts';

declare module '../physics.ts' {
  interface PhysicsService {
    /** Moves a body to another layer, for example a character that turns into a loose `prop`. */
    setLayer(body: RAPIER.RigidBody, layer: PhysicsLayer): void;
    /** While true the body passes through `terrain`; `tunnel`, `static` and other bodies still stop it. */
    setUnderground(body: RAPIER.RigidBody, underground: boolean): void;
    isUnderground(body: RAPIER.RigidBody): boolean;
    /**
     * What the body collides with right now, as an interaction groups value. Pass it to wheel rays, shape casts
     * and character controllers, so they ignore the terrain exactly when the body does.
     */
    groupsOf(body: RAPIER.RigidBody): number;
    /**
     * Rapier finds new colliders only after the next step. `raycast` and `overlapSphere` take care of that; call
     * this before you ask `world` directly in `start` or right after `addStatic`.
     */
    refresh(): void;
  }
}
