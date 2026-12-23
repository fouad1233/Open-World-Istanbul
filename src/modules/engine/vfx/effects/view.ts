import type { PerspectiveCamera } from 'three/webgpu';
import type { Point3 } from '@contracts';

/** The camera as the effects need it: distance and "is this ball on the screen", without objects per call. */
export class View {
  readonly eye: Point3 = { x: 0, y: 0, z: 0 };
  readonly forward: Point3 = { x: 0, y: 0, z: -1 };
  /** Half opening angle of the cone around the screen corners. */
  #cos = 0.7;
  #sin = 0.7;

  update(camera: PerspectiveCamera): void {
    // The camera moves after `update`; last frame's place is close enough here.
    const m = camera.matrixWorld.elements, { eye, forward } = this;
    eye.x = m[12]!;
    eye.y = m[13]!;
    eye.z = m[14]!;
    forward.x = -m[8]!;
    forward.y = -m[9]!;
    forward.z = -m[10]!;
    const half = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom, corner = Math.atan(half * Math.hypot(1, camera.aspect));
    this.#cos = Math.cos(corner);
    this.#sin = Math.sin(corner);
  }

  distance(p: Point3): number {
    return Math.hypot(p.x - this.eye.x, p.y - this.eye.y, p.z - this.eye.z);
  }

  sees(p: Point3, radius: number): boolean {
    const x = p.x - this.eye.x, y = p.y - this.eye.y, z = p.z - this.eye.z;
    const along = x * this.forward.x + y * this.forward.y + z * this.forward.z, d2 = x * x + y * y + z * z;
    if (d2 < radius * radius) return true;
    const across = Math.sqrt(Math.max(d2 - along * along, 0));
    // Distance from the ball's middle to the surface of the cone.
    return across * this.#cos - along * this.#sin < radius;
  }
}
