import type { Object3D } from 'three/webgpu';
import { damp } from '@core/math/index.ts';

/** A door or lid that swings to an angle and stops softly. */
export class Swing {
  readonly #node: Object3D | undefined;
  readonly #axis: 'x' | 'y';
  readonly #open: number;
  #goal = 0;
  #angle = 0;

  constructor(node: Object3D | undefined, axis: 'x' | 'y', open: number) {
    this.#node = node;
    this.#axis = axis;
    this.#open = open;
  }

  get isOpen(): boolean {
    return this.#goal !== 0;
  }

  set(open: boolean): void {
    this.#goal = open ? this.#open : 0;
  }

  update(dt: number): void {
    if (this.#angle === this.#goal || !this.#node) return;
    this.#angle = Math.abs(this.#angle - this.#goal) < 0.002 ? this.#goal : damp(this.#angle, this.#goal, 7, dt);
    this.#node.rotation[this.#axis] = this.#angle;
  }
}

export const wait = (seconds: number): Promise<void> => new Promise((done) => setTimeout(done, seconds * 1000));
