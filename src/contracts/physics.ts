/** Rapier behind a thin contract. Fixed 60 Hz steps; see `GameModule` for the hook order. */
import type RAPIER from '@dimforge/rapier3d-compat';
import type { ColliderShape } from './model.ts';
import type { EntityRef } from './entities.ts';
import type { Point3, Unsubscribe, Vec3 } from './common.ts';

export type PhysicsLayer = 'terrain' | 'static' | 'vehicle' | 'character' | 'prop' | 'sensor' | 'tunnel';

export interface RayOptions {
  layers?: readonly PhysicsLayer[];
  ignore?: EntityRef | RAPIER.RigidBody;
}

export interface RayHit {
  point: Vec3;
  normal: Vec3;
  distance: number;
  collider: RAPIER.Collider;
  entity?: EntityRef;
}

export interface ContactEvent {
  a: EntityRef | null;
  b: EntityRef | null;
  point: Vec3;
  /** Newton-seconds along the contact normal. */
  impulse: number;
}

export interface PhysicsService {
  readonly rapier: typeof RAPIER;
  readonly world: RAPIER.World;
  /** Interaction groups value for a collider on this layer. */
  groups(layer: PhysicsLayer): number;
  /** Fixed colliders, for example a tile or a landmark. Dispose to remove. */
  addStatic(shapes: readonly ColliderShape[], transform: { position: Vec3; yaw: number }, layer?: PhysicsLayer): Unsubscribe;
  createBody(desc: RAPIER.RigidBodyDesc, shapes: readonly ColliderShape[], opts: { layer: PhysicsLayer; owner?: EntityRef; density?: number; friction?: number; restitution?: number }): RAPIER.RigidBody;
  removeBody(body: RAPIER.RigidBody): void;
  ownerOf(collider: RAPIER.Collider): EntityRef | null;
  raycast(origin: Point3, direction: Point3, maxDistance: number, opts?: RayOptions): RayHit | null;
  overlapSphere(center: Point3, radius: number, layers?: readonly PhysicsLayer[]): readonly RAPIER.Collider[];
  onContact(handler: (contact: ContactEvent) => void): Unsubscribe;
}
