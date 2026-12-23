import type RAPIER from '@dimforge/rapier3d-compat';
import type { ColliderShape, EntityRef, PhysicsService, Point3, Vec3, VehicleDef, VehicleMode } from '@contracts';
import { layOn, setTurn, type Quat } from './quat.ts';

/** Metres between road and body: kerbs pass below, walls do not. */
const CLEARANCE = 0.28;
/** Bodywork slides along walls instead of sticking to them. */
const FRICTION = 0.3;

export const onWheels = (def: VehicleDef): boolean => 'gears' in def.physics;
export const twoWheeled = (def: VehicleDef): boolean => def.kind === 'bike' || def.kind === 'bicycle';

/** Hull of a vehicle that brings none: a tub whose underside rises at both ends, so that it climbs stairs, and a narrower cabin. */
export function defaultShapes(def: VehicleDef): ColliderShape[] {
  const { length, width, height } = def.dimensions, half = length / 2;
  if (!onWheels(def)) return [{ shape: 'box', center: [0, height / 2, 0], halfExtents: [width / 2, height / 2, half] }];
  const low = Math.min(CLEARANCE, height * 0.25), zs = def.wheels.map((w) => w.position[2]), r = def.wheels[0]!.radius;
  const front = Math.max(-half * 0.95, Math.min(...zs) - r), back = Math.min(half * 0.95, Math.max(...zs) + r), lift = Math.min(0.3, height * 0.2);
  /** `[height, z]` of the outline, the same on both sides. */
  const hull = (x: number, outline: ReadonlyArray<readonly [number, number]>): ColliderShape => ({ shape: 'hull', points: Float32Array.from(outline.flatMap(([y, z]) => [-x, y, z, x, y, z])) });
  const tub = (x: number, top: number): ColliderShape => hull(x, [[low, front], [low, back], [low + lift, -half * 0.99], [low + lift, half * 0.99], [top, -half * 0.98], [top, half * 0.98]]);
  if (twoWheeled(def)) return [tub(width * 0.18, height * 0.85)];
  // Buses, vans and lorries are boxes all the way up.
  if (height > 1.85) return [tub(width * 0.49, height)];
  const belt = height * 0.62;
  return [tub(width * 0.485, belt), hull(width * 0.4, [[belt, -half * 0.45], [belt, half * 0.75], [height * 0.98, -half * 0.1], [height * 0.98, half * 0.5]])];
}

export function inertiaOf(mass: number, { length, width, height }: VehicleDef['dimensions']): { x: number; y: number; z: number } {
  const k = mass / 12;
  return { x: k * (length ** 2 + height ** 2) * 0.85, y: k * (length ** 2 + width ** 2) * 0.88, z: k * (width ** 2 + height ** 2) };
}

export function createBody(physics: PhysicsService, def: VehicleDef, owner: EntityRef, at: Point3, turn: Quat, mode: VehicleMode): RAPIER.RigidBody {
  const { RigidBodyDesc } = physics.rapier, { mass } = def.physics;
  const desc = mode === 'kinematic' ? RigidBodyDesc.kinematicPositionBased() : RigidBodyDesc.dynamic();
  const c: Vec3 = 'centreOfMass' in def.physics ? def.physics.centreOfMass : [0, def.dimensions.height * 0.4, 0];
  desc.setTranslation(at.x, at.y, at.z).setRotation(turn).setLinearDamping(0.02).setAngularDamping(0.05).setSleeping(mode === 'parked');
  desc.setAdditionalMassProperties(mass, { x: c[0], y: c[1], z: c[2] }, inertiaOf(mass, def.dimensions), { x: 0, y: 0, z: 0, w: 1 });
  const body = physics.createBody(desc, def.colliders?.length ? def.colliders : defaultShapes(def), { layer: 'vehicle', owner, friction: FRICTION, restitution: 0.05 });
  // Creating the shapes may have woken it.
  if (mode === 'parked') body.sleep();
  return body;
}

/**
 * Puts wheels on the road: height, slope and camber under the four corners. Changes `at` and `turn`; false = no ground
 * within reach, for example because the tile is not loaded yet.
 */
export function settle(physics: PhysicsService, def: VehicleDef, at: Point3, yaw: number, turn: Quat, ignore?: RAPIER.RigidBody): boolean {
  setTurn(turn, yaw);
  if (!onWheels(def)) return true;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)], heights: number[] = [];
  const zs = def.wheels.map((w) => w.position[2]), front = Math.min(...zs), rear = Math.max(...zs), side = Math.max(0.15, ...def.wheels.map((w) => Math.abs(w.position[0])));
  for (const [x, z] of [[-side, front], [side, front], [-side, rear], [side, rear]] as const) {
    const hit = physics.raycast({ x: at.x + x * c + z * s, y: at.y + 1.2, z: at.z - x * s + z * c }, DOWN, 3, { layers: ['terrain', 'static', 'tunnel'], ...(ignore ? { ignore } : {}) });
    if (hit) heights.push(hit.point[1]);
  }
  if (heights.length < 4) return false;
  const [fl, fr, rl, rr] = heights as [number, number, number, number];
  // Height differences over wheelbase and track as a normal in the frame of the vehicle, then turned by yaw.
  const nx = -(fr + rr - fl - rl) / (4 * side), nz = -(rl + rr - fl - fr) / (2 * (rear - front || 1));
  if (Math.hypot(nx, nz) > 0.8) return false;
  layOn(turn, yaw, [nx * c + nz * s, 1, -nx * s + nz * c]);
  // The origin lies halfway between front and rear only if the wheels do.
  const share = -front / (rear - front || 1);
  at.y = ((fl + fr) / 2) * (1 - share) + ((rl + rr) / 2) * share;
  if (twoWheeled(def)) setTurn(turn, yaw, Math.atan2(nz, 1));
  return true;
}
const DOWN: Point3 = { x: 0, y: -1, z: 0 };
