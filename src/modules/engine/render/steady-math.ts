import type { Matrix4, PerspectiveCamera } from 'three/webgpu';

/** Digits of `index` mirrored at the decimal point, 0..1: any number of them in a row spreads evenly. */
export function halton(index: number, base: number): number {
  let value = 0;
  for (let share = 1 / base; index > 0; index = Math.floor(index / base), share /= base) value += share * (index % base);
  return value;
}

/** Pictures until the camera has looked through every part of a pixel: at 1.8 pixels of the canvas for one of the scene each of them gets five. */
export const ROUND = 16;
/** Where in a pixel the camera looks, -0.5..0.5, one place per picture. */
export const SHIFTS: readonly (readonly [number, number])[] = Array.from({ length: ROUND }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

/** Turns the golden ratio into steps that never repeat: the noise of every pixel runs evenly through 0..1. */
export const GOLDEN = 0.61803398875;

/** Metres a camera may jump, on top of three times its last step, before it is another view. Radians it may turn. Share its lens may change. */
const LEAP = 3, SWING = 0.7, ZOOM = 0.2;

/** Where the camera stood in the last picture, and whether this one is still the same look at the world. */
export class Eye {
  readonly #place = [0, 0, 0];
  readonly #turn = [0, 0, 0, 1];
  #lens = 0;
  #step = 0;

  /** `true` = a cut: teleport, another view, the door of a room. Call it once for every picture. */
  follow({ position: p, quaternion: q, projectionMatrix: { elements: e } }: Pick<PerspectiveCamera, 'position' | 'quaternion' | 'projectionMatrix'>): boolean {
    const a = this.#place, t = this.#turn, step = Math.hypot(p.x - a[0]!, p.y - a[1]!, p.z - a[2]!), lens = e[5]!;
    const turned = 2 * Math.acos(Math.min(1, Math.abs(q.x * t[0]! + q.y * t[1]! + q.z * t[2]! + q.w * t[3]!)));
    const cut = step > LEAP + 3 * this.#step || turned > SWING || Math.abs(lens / (this.#lens || lens) - 1) > ZOOM;
    // After a jump the camera does not go on at that speed.
    this.#step = cut ? 0 : step;
    [a[0], a[1], a[2]] = [p.x, p.y, p.z];
    [t[0], t[1], t[2], t[3]] = [q.x, q.y, q.z, q.w];
    this.#lens = lens;
    return cut;
  }
}

/** Moves the whole picture by a part of a pixel. `x`, `y` in pixels of a picture of `width` × `height`, y down. */
export function shift(projection: Matrix4, x: number, y: number, width: number, height: number): void {
  const e = projection.elements, dx = (-2 * x) / width, dy = (2 * y) / height;
  // Clip space: what is added to x and y has to be a share of w.
  for (let i = 0; i < 4; i++) {
    e[i * 4]! += dx * e[i * 4 + 3]!;
    e[i * 4 + 1]! += dy * e[i * 4 + 3]!;
  }
}
