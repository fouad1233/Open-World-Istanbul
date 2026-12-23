import type { PerspectiveCamera } from 'three/webgpu';

/** What the camera sees, a little wider: it may still turn after this module has made its list. */
export class ViewCone {
  /** Distances times this = distances with the usual field of view: a telephoto lens needs better bodies. */
  zoom = 1;
  #m: ArrayLike<number> = [];
  #tanX = 1;
  #tanY = 1;

  set(camera: PerspectiveCamera): void {
    const p = camera.projectionMatrix.elements;
    camera.updateMatrixWorld();
    this.#m = camera.matrixWorldInverse.elements;
    this.#tanX = 1 / Math.abs(p[0]) + 0.1;
    this.#tanY = 1 / Math.abs(p[5]) + 0.1;
    this.zoom = 1 / Math.abs(p[5]) / 0.55;
  }

  sees(x: number, y: number, z: number, r: number): boolean {
    const e = this.#m, d = -(e[2]! * x + e[6]! * y + e[10]! * z + e[14]!), deep = Math.max(d, 0);
    return d > -r && Math.abs(e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) - r * 1.5 < deep * this.#tanX && Math.abs(e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) - r * 1.5 < deep * this.#tanY;
  }
}
