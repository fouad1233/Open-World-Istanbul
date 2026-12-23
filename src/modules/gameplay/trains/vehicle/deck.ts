import type RAPIER from '@dimforge/rapier3d-compat';
import type { EntityRef, PhysicsService, Point3, Vehicle, VehicleDef } from '@contracts';
import type { Coach } from './coach.ts';

export interface Turn { x: number; y: number; z: number; w: number }
export interface CarPose { x: number; y: number; z: number; q: Turn; yaw: number }

export const carPose = (): CarPose => ({ x: 0, y: 0, z: 0, q: { x: 0, y: 0, z: 0, w: 1 }, yaw: 0 });

export function setPose(p: CarPose, x: number, y: number, z: number, yaw: number, pitch: number): void {
  p.x = x;
  p.y = y;
  p.z = z;
  p.yaw = yaw;
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2);
  p.q.x = cy * sx;
  p.q.y = sy * cx;
  p.q.z = -sy * sx;
  p.q.w = cy * cx;
}

export function mixPose(a: CarPose, b: CarPose, t: number, out: CarPose): void {
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;
  const p = a.q, q = b.q, s = p.x * q.x + p.y * q.y + p.z * q.z + p.w * q.w < 0 ? -t : t, r = 1 - t, o = out.q;
  o.x = p.x * r + q.x * s;
  o.y = p.y * r + q.y * s;
  o.z = p.z * r + q.z * s;
  o.w = p.w * r + q.w * s;
  const l = Math.hypot(o.x, o.y, o.z, o.w);
  o.x /= l;
  o.y /= l;
  o.z /= l;
  o.w /= l;
  out.yaw = Math.atan2(2 * (o.w * o.y + o.x * o.z), 1 - 2 * (o.x * o.x + o.y * o.y));
}

export function rotate(q: Turn, x: number, y: number, z: number, out: Point3): Point3 {
  const ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z;
  out.x = ix * q.w - iw * q.x - iy * q.z + iz * q.y;
  out.y = iy * q.w - iw * q.y - iz * q.x + ix * q.z;
  out.z = iz * q.w - iw * q.z - ix * q.y + iy * q.x;
  return out;
}

/**
 * One car as something to stand on. A train that bends cannot be one rigid body, so every car near the player gets its own; to
 * the player and the camera it looks like a vehicle, because they glue themselves to the picture of whatever has a `turn`.
 */
export class Deck implements EntityRef {
  id = 0;
  readonly kind = 'vehicle';
  readonly tags: ReadonlySet<string> = new Set(['rail', 'deck']);
  readonly alive = true;
  readonly radius: number;
  readonly train: Vehicle;
  readonly coach: Coach;
  readonly body: RAPIER.RigidBody;
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  readonly #physics: PhysicsService;
  readonly #shown: () => CarPose;
  readonly #leaves: RAPIER.Collider[] = [];

  /** `shown` = where the car is drawn in this frame. */
  constructor(physics: PhysicsService, train: Vehicle, coach: Coach, at: CarPose, shown: () => CarPose) {
    this.#physics = physics;
    this.train = train;
    this.coach = coach;
    this.#shown = shown;
    this.radius = coach.car.length / 2;
    const desc = physics.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(at.x, at.y, at.z).setRotation(at.q);
    this.body = physics.createBody(desc, [...coach.colliders, ...coach.doors.map((d) => d.collider)], { layer: 'vehicle', owner: this, friction: 0.6 });
    const n = this.body.numColliders();
    for (let i = n - coach.doors.length; i < n; i++) this.#leaves.push(this.body.collider(i));
  }

  get def(): VehicleDef {
    return this.train.def;
  }
  get model(): Vehicle['model'] {
    return this.train.model;
  }
  get position(): Readonly<Point3> {
    return this.#shown();
  }
  get turn(): Turn {
    return this.#shown().q;
  }
  get yaw(): number {
    return this.#shown().yaw;
  }

  move(to: CarPose, velocity: Point3): void {
    this.body.setNextKinematicTranslation(to);
    this.body.setNextKinematicRotation(to.q);
    Object.assign(this.velocity, velocity);
  }

  /** `side` = 1 right, -1 left, 0 none; seen towards the front of the vehicle. */
  openDoors(side: number): void {
    this.coach.doors.forEach((d, i) => this.#leaves[i]?.setEnabled(d.side !== side));
  }

  /** A place in the car as world coordinates of this frame. */
  toWorld(x: number, y: number, z: number, out: Point3): Point3 {
    const p = this.#shown();
    rotate(p.q, x, y, z, out);
    out.x += p.x;
    out.y += p.y;
    out.z += p.z;
    return out;
  }

  dispose(): void {
    this.#physics.removeBody(this.body);
  }
}
