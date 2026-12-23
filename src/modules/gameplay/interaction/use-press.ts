/** Seconds until a broken-off ring has run back to empty. */
const FALL = 0.18;

/**
 * The interact button as the hand feels it: a tap uses at once, a hold fills a ring. A press counts only for the thing
 * it began on, so walking on with the key down or the press that ended the last action never triggers anything.
 */
export class UsePress {
  #target: unknown = null;
  #armed = false;
  /** 0..1 */
  progress = 0;

  /** True in the frame in which the thing is used. */
  update(dt: number, target: unknown, hold: number, down: boolean, pressed: boolean): boolean {
    if (target !== this.#target) {
      this.#target = target;
      this.#armed = false;
      this.progress = 0;
    }
    if (target === null) return false;
    if (pressed) this.#armed = true;
    if (!down && !pressed) this.#armed = false;
    if (hold <= 0) {
      if (!pressed) return false;
      this.#armed = false;
      return true;
    }
    if (!this.#armed) {
      this.progress = Math.max(0, this.progress - dt / FALL);
      return false;
    }
    this.progress += dt / hold;
    if (this.progress < 1) return false;
    this.progress = 0;
    this.#armed = false;
    return true;
  }
}
