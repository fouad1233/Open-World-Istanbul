/**
 * Depth of field as in a real lens: many pictures of the frozen world, each from another point of the opening and all aimed
 * at the same sharp point, laid over each other. Works with every quality level because it only needs finished pictures.
 */
import { Quaternion, Vector3, type PerspectiveCamera } from 'three/webgpu';

/** Pictures per exposure. The first ones look like double vision, from about twelve on it is a blur. */
export const EXPOSURES = 40;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Evenly spread points in a circle of radius 1; the order fills the circle evenly from the start. */
export function apertureSample(i: number, n: number): [x: number, y: number] {
  // A stride without a common divisor visits rim and middle in turns.
  const k = (i * 17) % n, r = Math.sqrt((k + 0.5) / n), a = k * GOLDEN;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

export class Lens {
  /** What has been exposed so far, over the live picture. */
  readonly canvas = document.createElement('canvas');
  readonly #scratch = document.createElement('canvas');
  readonly #position = new Vector3();
  readonly #turn = new Quaternion();
  readonly #right = new Vector3();
  readonly #up = new Vector3();
  readonly #from = new Vector3();
  readonly #to = new Vector3();
  readonly #bend = new Quaternion();
  #sum: Float32Array | null = null;
  #count = 0;
  #waiting = 0;

  get count(): number {
    return this.#count;
  }

  get done(): boolean {
    return this.#count >= EXPOSURES;
  }

  /** The view or the world has changed. */
  reset(): void {
    this.#count = 0;
    // Two frames for temporal antialiasing to forget the old view.
    this.#waiting = 3;
    this.canvas.hidden = true;
  }

  /** Moves the camera to the next point of the opening. `radius` and `focus` in metres. */
  aim(camera: PerspectiveCamera, radius: number, focus: number): void {
    if (this.#waiting > 0 || this.done) return;
    const [x, y] = apertureSample(this.#count, EXPOSURES);
    this.#position.copy(camera.position);
    this.#turn.copy(camera.quaternion);
    this.#right.set(1, 0, 0).applyQuaternion(this.#turn);
    this.#up.set(0, 1, 0).applyQuaternion(this.#turn);
    const front = this.#from.set(0, 0, -1).applyQuaternion(this.#turn);
    camera.position.addScaledVector(this.#right, x * radius).addScaledVector(this.#up, y * radius);
    this.#to.copy(front).multiplyScalar(focus).addScaledVector(this.#right, -x * radius).addScaledVector(this.#up, -y * radius).normalize();
    camera.quaternion.premultiply(this.#bend.setFromUnitVectors(front, this.#to));
    camera.updateMatrixWorld();
  }

  /** Call right after the picture was drawn, in the same task: later the browser has thrown it away. */
  expose(picture: HTMLCanvasElement): void {
    if (this.#waiting > 0) return void this.#waiting--;
    if (this.done) return;
    const { width, height } = picture;
    if (this.canvas.width !== width || this.canvas.height !== height || !this.#sum) {
      for (const c of [this.canvas, this.#scratch]) Object.assign(c, { width, height });
      this.#sum = new Float32Array(width * height * 3);
      this.#count = 0;
    }
    const g = this.#scratch.getContext('2d', { willReadFrequently: true })!, sum = this.#sum;
    g.drawImage(picture, 0, 0);
    const image = g.getImageData(0, 0, width, height), { data } = image;
    if (this.#count === 0) sum.fill(0);
    const n = ++this.#count;
    // Highlights weigh more, as light does; that is what makes the lamps in the background round.
    for (let i = 0, k = 0; i < data.length; i += 4, k += 3) {
      const r = (sum[k]! += data[i]! * data[i]!), gg = (sum[k + 1]! += data[i + 1]! * data[i + 1]!), b = (sum[k + 2]! += data[i + 2]! * data[i + 2]!);
      data[i] = Math.sqrt(r / n);
      data[i + 1] = Math.sqrt(gg / n);
      data[i + 2] = Math.sqrt(b / n);
    }
    if (n < 6 && n !== EXPOSURES) return;
    this.canvas.getContext('2d')!.putImageData(image, 0, 0);
    this.canvas.hidden = false;
  }

  /** Puts the camera back to the middle of the lens. */
  restore(camera: PerspectiveCamera): void {
    camera.position.copy(this.#position);
    camera.quaternion.copy(this.#turn);
  }

  dispose(): void {
    this.#sum = null;
    this.canvas.remove();
  }
}
