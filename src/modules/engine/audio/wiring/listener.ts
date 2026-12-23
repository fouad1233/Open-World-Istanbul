import type { Point3 } from '@contracts';
import type { Ear } from '../mix/hearing.ts';

/** Column-major world matrix of the camera, as three.js keeps it. */
interface CameraLike { matrixWorld: { elements: ArrayLike<number> } }

/** The ears sit at the camera. Without a camera (tests, server) they sit on the player. */
export class Listener {
  readonly #ear: Ear;
  #known = false;

  constructor(ear: Ear) {
    this.#ear = ear;
  }

  /** False when there is nobody to hear anything. */
  update(dt: number, camera: CameraLike | undefined, player: { position: Readonly<Point3>; yaw: number } | undefined): boolean {
    const e = this.#ear;
    let x: number, y: number, z: number;
    if (camera) {
      const m = camera.matrixWorld.elements, flat = Math.hypot(m[0]!, m[2]!) || 1;
      e.rightX = m[0]! / flat;
      e.rightZ = m[2]! / flat;
      [x, y, z] = [m[12]!, m[13]!, m[14]!];
    } else if (player) {
      e.rightX = Math.cos(player.yaw);
      e.rightZ = -Math.sin(player.yaw);
      ({ x, y, z } = player.position);
    } else return false;
    const k = Math.min(1, dt * 9), vx = (x - e.x) / dt, vy = (y - e.y) / dt, vz = (z - e.z) / dt;
    // A camera cut is not a movement.
    const cut = !this.#known || vx * vx + vy * vy + vz * vz > 340 * 340;
    e.vx = cut ? 0 : e.vx + (vx - e.vx) * k;
    e.vy = cut ? 0 : e.vy + (vy - e.vy) * k;
    e.vz = cut ? 0 : e.vz + (vz - e.vz) * k;
    e.x = x;
    e.y = y;
    e.z = z;
    this.#known = true;
    return true;
  }
}
