/** Which things can throw a shadow that the player sees. Pure numbers; `casters.ts` applies them to the scene. */

/** The camera may turn this much (radians) before a map must be drawn again, and the view is taken this much wider. */
export const TURN = 0.14;
const WIDER = 0.2;
/** Things thinner than this many texels are only noise in the map. */
export const TEXELS = 2;
/** Shadows may fall on ground this far below the camera or the thing itself. */
const BELOW = 45;
const LONGEST = 1600;

/** The view as five planes through the eye: left, right, bottom, top, and the near end of the slice. Normals point inwards. */
export class ShadowView {
  readonly #n = new Float64Array(15);
  #x = 0;
  #y = 0;
  #z = 0;
  #sx = 0;
  #sy = 1;
  #sz = 0;

  /** `e` = matrixWorld of the camera, `tanX` and `tanY` = half its view, the sun as a unit vector towards it. */
  set(e: ArrayLike<number>, tanX: number, tanY: number, sx: number, sy: number, sz: number): void {
    const n = this.#n, plane = (i: number, r: number, u: number, f: number): void => {
      for (let k = 0; k < 3; k++) n[i * 3 + k] = r * e[k]! + u * e[4 + k]! - f * e[8 + k]!;
    };
    const ax = Math.min(1.5, Math.atan(tanX) + WIDER), ay = Math.min(1.5, Math.atan(tanY) + WIDER);
    plane(0, Math.cos(ax), 0, Math.sin(ax));
    plane(1, -Math.cos(ax), 0, Math.sin(ax));
    plane(2, 0, Math.cos(ay), Math.sin(ay));
    plane(3, 0, -Math.cos(ay), Math.sin(ay));
    plane(4, 0, 0, 1);
    [this.#x, this.#y, this.#z, this.#sx, this.#sy, this.#sz] = [e[12]!, e[13]!, e[14]!, sx, sy, sz];
  }

  /**
   * Can the shadow of this sphere fall on something the camera sees farther away than `near`? The shadow is a line from the
   * sphere away from the sun down to the ground; it misses when all of it lies outside one plane.
   */
  catches(x: number, y: number, z: number, r: number, near: number): boolean {
    const n = this.#n, dx = x - this.#x, dy = y - this.#y, dz = z - this.#z;
    const drop = Math.max(dy + r + BELOW, 2 * r + BELOW), way = Math.min(LONGEST, drop / Math.max(0.03, this.#sy));
    for (let i = 0; i < 15; i += 3) {
      const d = n[i]! * dx + n[i + 1]! * dy + n[i + 2]! * dz - (i === 12 ? near : 0);
      if (d < -r && d - way * (n[i]! * this.#sx + n[i + 1]! * this.#sy + n[i + 2]! * this.#sz) < -r) return false;
    }
    return true;
  }
}
