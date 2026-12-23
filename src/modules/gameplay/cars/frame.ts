import type RAPIER from '@dimforge/rapier3d-compat';
import type { Point3 } from '@contracts';

/** Position, axes and speeds of a body, read once per step; forces are collected and handed over in one piece. */
export class BodyFrame {
  readonly body: RAPIER.RigidBody;
  readonly position: Point3 = { x: 0, y: 0, z: 0 };
  readonly centre: Point3 = { x: 0, y: 0, z: 0 };
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  readonly spin: Point3 = { x: 0, y: 0, z: 0 };
  readonly right: Point3 = { x: 1, y: 0, z: 0 };
  readonly up: Point3 = { x: 0, y: 1, z: 0 };
  readonly back: Point3 = { x: 0, y: 0, z: 1 };
  readonly #q = { x: 0, y: 0, z: 0, w: 1 };
  readonly #force: Point3 = { x: 0, y: 0, z: 0 };
  readonly #torque: Point3 = { x: 0, y: 0, z: 0 };

  constructor(body: RAPIER.RigidBody) {
    this.body = body;
  }

  read(): void {
    const { body, right: r, up: u, back: b } = this, { x, y, z, w } = body.rotation(this.#q as RAPIER.Quaternion);
    body.translation(this.position as RAPIER.Vector);
    body.worldCom(this.centre as RAPIER.Vector);
    body.linvel(this.velocity as RAPIER.Vector);
    body.angvel(this.spin as RAPIER.Vector);
    r.x = 1 - 2 * (y * y + z * z);
    r.y = 2 * (x * y + z * w);
    r.z = 2 * (x * z - y * w);
    u.x = 2 * (x * y - z * w);
    u.y = 1 - 2 * (x * x + z * z);
    u.z = 2 * (y * z + x * w);
    b.x = 2 * (x * z + y * w);
    b.y = 2 * (y * z - x * w);
    b.z = 1 - 2 * (x * x + y * y);
    const f = this.#force, t = this.#torque;
    f.x = f.y = f.z = t.x = t.y = t.z = 0;
  }

  /** Metres per second along the nose. */
  get forward(): number {
    const { velocity: v, back: b } = this;
    return -(v.x * b.x + v.y * b.y + v.z * b.z);
  }

  /** Metres per second to the right. */
  get sideways(): number {
    const { velocity: v, right: r } = this;
    return v.x * r.x + v.y * r.y + v.z * r.z;
  }

  spinAbout(axis: Point3): number {
    const { spin: s } = this;
    return s.x * axis.x + s.y * axis.y + s.z * axis.z;
  }

  toWorld(x: number, y: number, z: number, out: Point3): Point3 {
    const { position: p, right: r, up: u, back: b } = this;
    out.x = p.x + r.x * x + u.x * y + b.x * z;
    out.y = p.y + r.y * x + u.y * y + b.y * z;
    out.z = p.z + r.z * x + u.z * y + b.z * z;
    return out;
  }

  velocityAt(at: Point3, out: Point3): Point3 {
    const { centre: c, velocity: v, spin: w } = this, x = at.x - c.x, y = at.y - c.y, z = at.z - c.z;
    out.x = v.x + w.y * z - w.z * y;
    out.y = v.y + w.z * x - w.x * z;
    out.z = v.z + w.x * y - w.y * x;
    return out;
  }

  push(x: number, y: number, z: number): void {
    const f = this.#force;
    f.x += x;
    f.y += y;
    f.z += z;
  }

  pushAt(x: number, y: number, z: number, at: Point3): void {
    const { centre: c } = this, t = this.#torque, rx = at.x - c.x, ry = at.y - c.y, rz = at.z - c.z;
    this.push(x, y, z);
    t.x += ry * z - rz * y;
    t.y += rz * x - rx * z;
    t.z += rx * y - ry * x;
  }

  turn(axis: Point3, torque: number): void {
    const t = this.#torque;
    t.x += axis.x * torque;
    t.y += axis.y * torque;
    t.z += axis.z * torque;
  }

  /** Newtons and newton-metres of this step to impulses. */
  apply(dt: number): void {
    const f = this.#force, t = this.#torque;
    f.x *= dt;
    f.y *= dt;
    f.z *= dt;
    t.x *= dt;
    t.y *= dt;
    t.z *= dt;
    if (!Number.isFinite(f.x + f.y + f.z + t.x + t.y + t.z)) return;
    this.body.applyImpulse(f as RAPIER.Vector, true);
    this.body.applyTorqueImpulse(t as RAPIER.Vector, true);
  }
}
