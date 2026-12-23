import type RAPIER from '@dimforge/rapier3d-compat';
import type { Point3 } from '@contracts';

/**
 * Pose and motion of a body, read once per step, and a collector for forces: everything pushed in goes to the
 * body as one impulse. Local axes are those of the model: +x right, +y up, -z forward, from the body origin.
 */
export class RigidFrame {
  readonly origin: Point3 = { x: 0, y: 0, z: 0 };
  readonly centre: Point3 = { x: 0, y: 0, z: 0 };
  /** Velocity of the centre of mass, world axes. */
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  /** Angular velocity, world axes. */
  readonly spin: Point3 = { x: 0, y: 0, z: 0 };
  readonly right: Point3 = { x: 1, y: 0, z: 0 };
  readonly up: Point3 = { x: 0, y: 1, z: 0 };
  readonly back: Point3 = { x: 0, y: 0, z: 1 };
  readonly #q = { x: 0, y: 0, z: 0, w: 1 };
  readonly #force: Point3 = { x: 0, y: 0, z: 0 };
  readonly #torque: Point3 = { x: 0, y: 0, z: 0 };

  read(body: RAPIER.RigidBody): void {
    body.translation(this.origin);
    body.worldCom(this.centre);
    body.linvel(this.velocity);
    body.angvel(this.spin);
    const { x, y, z, w } = body.rotation(this.#q);
    set(this.right, 1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y));
    set(this.up, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x));
    set(this.back, 2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y));
    set(this.#force, 0, 0, 0);
    set(this.#torque, 0, 0, 0);
  }

  /** Heading of the nose, `rotation.y` convention. */
  get yaw(): number {
    return Math.atan2(this.back.x, this.back.z);
  }

  /** Radians, nose up positive. */
  get pitch(): number {
    return Math.asin(Math.max(-1, Math.min(1, -this.back.y)));
  }

  /** Radians, right side down positive. */
  get roll(): number {
    return Math.atan2(-this.right.y, this.up.y);
  }

  /** World position of a local point. */
  point(x: number, y: number, z: number, out: Point3): Point3 {
    const { origin: o, right: r, up: u, back: b } = this;
    return set(out, o.x + r.x * x + u.x * y + b.x * z, o.y + r.y * x + u.y * y + b.y * z, o.z + r.z * x + u.z * y + b.z * z);
  }

  /** World velocity of the material at a world point. */
  velocityAt(p: Point3, out: Point3): Point3 {
    const { centre: c, spin: w, velocity: v } = this;
    const x = p.x - c.x, y = p.y - c.y, z = p.z - c.z;
    return set(out, v.x + w.y * z - w.z * y, v.y + w.z * x - w.x * z, v.z + w.x * y - w.y * x);
  }

  /** World direction seen from the body. */
  toLocal(v: Point3, out: Point3): Point3 {
    const { right: r, up: u, back: b } = this;
    return set(out, v.x * r.x + v.y * r.y + v.z * r.z, v.x * u.x + v.y * u.y + v.z * u.z, v.x * b.x + v.y * b.y + v.z * b.z);
  }

  /** Newtons in world axes at a world point; without a point at the centre of mass. */
  push(x: number, y: number, z: number, at?: Point3): void {
    const f = this.#force;
    f.x += x;
    f.y += y;
    f.z += z;
    if (!at) return;
    const c = this.centre, t = this.#torque, rx = at.x - c.x, ry = at.y - c.y, rz = at.z - c.z;
    t.x += ry * z - rz * y;
    t.y += rz * x - rx * z;
    t.z += rx * y - ry * x;
  }

  /** Newtons in body axes. */
  pushLocal(x: number, y: number, z: number, at?: Point3): void {
    const { right: r, up: u, back: b } = this;
    this.push(r.x * x + u.x * y + b.x * z, r.y * x + u.y * y + b.y * z, r.z * x + u.z * y + b.z * z, at);
  }

  /** Newton metres about the body axes: +x nose up, +y nose left, +z left side down. */
  twist(x: number, y: number, z: number): void {
    const { right: r, up: u, back: b } = this, t = this.#torque;
    t.x += r.x * x + u.x * y + b.x * z;
    t.y += r.y * x + u.y * y + b.y * z;
    t.z += r.z * x + u.z * y + b.z * z;
  }

  /** Newton metres about the world's vertical. */
  turn(y: number): void {
    this.#torque.y += y;
  }

  apply(body: RAPIER.RigidBody, dt: number): void {
    const f = this.#force, t = this.#torque;
    if (!Number.isFinite(f.x + f.y + f.z + t.x + t.y + t.z)) return;
    body.applyImpulse(set(f, f.x * dt, f.y * dt, f.z * dt), true);
    body.applyTorqueImpulse(set(t, t.x * dt, t.y * dt, t.z * dt), true);
  }
}

export function set<T extends Point3>(out: T, x: number, y: number, z: number): T {
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

/** The controller owns the weight of its vehicle: total mass, centre and moments of inertia about the body axes. */
export function setMass(body: RAPIER.RigidBody, mass: number, centre: Point3, inertia: Point3): void {
  for (let i = 0; i < body.numColliders(); i++) body.collider(i).setDensity(0);
  body.setAdditionalMassProperties(mass, centre, inertia, { x: 0, y: 0, z: 0, w: 1 }, true);
  body.recomputeMassPropertiesFromColliders();
}
