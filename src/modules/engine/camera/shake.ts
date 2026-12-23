import type { Quaternion, Vector3 } from 'three/webgpu';
import { Quaternion as Q, Vector3 as V } from 'three/webgpu';

const X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1);
const turn = new Q();

/** Sum of sines with odd ratios: smooth, never repeats in the time of a shake. */
const noise = (t: number, seed: number): number => (Math.sin(t * 17.3 + seed) + Math.sin(t * 29.1 + seed * 2.3) * 0.6 + Math.sin(t * 41.7 + seed * 5.1) * 0.35) / 1.95;

/** Knocks of the ground, the engine and the body. Strength 1 = an explosion beside you. */
export class Shake {
  #level = 0;
  #fade = 1;
  #time = 0;
  /** Lasting tremble, set every frame: speed, stall, rough ground. */
  hum = 0;

  add(strength: number, seconds = 0.5): void {
    if (strength <= this.#level) return;
    this.#level = Math.min(1.5, strength);
    this.#fade = this.#level / Math.max(0.05, seconds);
  }

  apply(position: Vector3, rotation: Quaternion, dt: number): void {
    this.#time += dt;
    this.#level = Math.max(0, this.#level - this.#fade * dt);
    const s = this.#level * this.#level + this.hum * 0.05;
    if (s < 1e-4) return;
    const t = this.#time;
    position.x += noise(t, 1) * s * 0.09;
    position.y += noise(t, 2) * s * 0.09;
    position.z += noise(t, 3) * s * 0.09;
    rotation.multiply(turn.setFromAxisAngle(X, noise(t, 4) * s * 0.045)).multiply(turn.setFromAxisAngle(Y, noise(t, 5) * s * 0.045)).multiply(turn.setFromAxisAngle(Z, noise(t, 6) * s * 0.07));
  }
}
