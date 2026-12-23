import { Quaternion, Vector3 } from 'three/webgpu';
import type { Point3 } from '@contracts';

/** One finished picture position. */
export class Pose {
  readonly position = new Vector3();
  readonly quaternion = new Quaternion();
  fov = 62;

  copy(p: Pose): this {
    this.position.copy(p.position);
    this.quaternion.copy(p.quaternion);
    this.fov = p.fov;
    return this;
  }
}

/** Unit vector of the view direction. */
export function viewDirection(yaw: number, pitch: number, out: Vector3): Vector3 {
  const c = Math.cos(pitch);
  return out.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c);
}

const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), FRONT = new Vector3(0, 0, 1);
const turn = new Quaternion();

/** Yaw, then pitch, then roll. */
export function orient(yaw: number, pitch: number, roll: number, out: Quaternion): Quaternion {
  out.setFromAxisAngle(UP, yaw).multiply(turn.setFromAxisAngle(RIGHT, pitch));
  return roll ? out.multiply(turn.setFromAxisAngle(FRONT, roll)) : out;
}

/** Follows a point with a little delay, but never farther behind than `leash`; rides along with a carrier without any delay. */
export class Follower {
  readonly at = new Vector3();
  #fresh = true;

  reset(): void {
    this.#fresh = true;
  }

  /** `carried` = movement of the deck since the last frame. Rates are per second. */
  follow(target: Readonly<Point3>, carried: Readonly<Point3> | null, rate: number, rateY: number, leash: number, dt: number): Vector3 {
    const p = this.at;
    if (this.#fresh || p.distanceToSquared(target as Vector3) > 144) {
      this.#fresh = false;
      return p.set(target.x, target.y, target.z);
    }
    if (carried) p.add(carried as Vector3);
    const k = Math.exp(-rate * dt), ky = Math.exp(-rateY * dt);
    let x = (p.x - target.x) * k, y = (p.y - target.y) * ky, z = (p.z - target.z) * k;
    const far = Math.hypot(x, z) / leash, high = Math.abs(y) / leash;
    if (far > 1) [x, z] = [x / far, z / far];
    if (high > 1) y /= high;
    return p.set(target.x + x, target.y + y, target.z + z);
  }
}
