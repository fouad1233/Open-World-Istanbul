import type { PerspectiveCamera } from 'three/webgpu';

/** Metres the camera may go before lists are made again. */
export const STALE = 0.6;

/** What the camera sees, a little wider: lists made with it stay right while the camera turns a few degrees. */
export class ViewCone {
  x = 0;
  y = 0;
  z = 0;
  readonly #m = new Float64Array(16);
  #tanX = 1;
  #tanY = 1;
  #growX = 1;
  #growY = 1;
  #fx = 0;
  #fy = 0;
  #fz = 1;

  /** True when the camera has moved or turned so far that lists must be made again. */
  moved(camera: PerspectiveCamera): boolean {
    const e = camera.matrixWorld.elements, turn = -e[8] * this.#fx - e[9] * this.#fy - e[10] * this.#fz;
    return Math.hypot(e[12] - this.x, e[13] - this.y, e[14] - this.z) > STALE || turn < 0.9994 || Math.abs(1 / camera.projectionMatrix.elements[5] + 0.13 - this.#tanY) > 0.02;
  }

  set(camera: PerspectiveCamera): void {
    const e = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
    [this.x, this.y, this.z, this.#fx, this.#fy, this.#fz] = [e[12], e[13], e[14], -e[8], -e[9], -e[10]];
    this.#m.set(camera.matrixWorldInverse.elements);
    this.#tanX = 1 / Math.abs(p[0]) + 0.13;
    this.#tanY = 1 / Math.abs(p[5]) + 0.13;
    this.#growX = Math.hypot(1, this.#tanX);
    this.#growY = Math.hypot(1, this.#tanY);
  }

  sees(x: number, y: number, z: number, r: number): boolean {
    const e = this.#m, d = -(e[2]! * x + e[6]! * y + e[10]! * z + e[14]!);
    if (d < -r) return false;
    const deep = Math.max(d, 0);
    return Math.abs(e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) - r * this.#growX < deep * this.#tanX && Math.abs(e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) - r * this.#growY < deep * this.#tanY;
  }
}
