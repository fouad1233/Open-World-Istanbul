import { approach, clamp } from '@core';

/** Radians of a door that is wide open. */
const WIDE = 1.12;
/** Openings per second. */
const SPEED = 3.2;

interface Door {
  node: string;
  want: number;
  open: number;
  /** Lock broken: swings with the car. */
  loose: boolean;
  swing: number;
  speed: number;
  gone: boolean;
}

/** Everything on hinges. Angles are only written to nodes that moved. */
export class Doors {
  readonly #doors = new Map<string, Door>();
  readonly #sides: string[];
  #busy = false;

  /** `parts`: nodes of the model that open. */
  constructor(parts: readonly string[]) {
    this.#sides = parts.filter((p) => p !== 'bonnet' && p !== 'boot');
    for (const node of parts) this.#doors.set(node, { node, want: 0, open: 0, loose: false, swing: 0, speed: 0, gone: false });
  }

  get parts(): Iterable<string> {
    return this.#doors.keys();
  }

  set(node: string | null, open: number): void {
    for (const id of node === null ? this.#sides : [node]) {
      const d = this.#doors.get(id);
      if (!d || d.gone) continue;
      d.want = clamp(open, 0, 1);
      this.#busy = true;
    }
  }

  /** Breaks the lock; a second blow tears it off. Returns true when it comes off. */
  strike(node: string, hard: boolean): boolean {
    const d = this.#doors.get(node);
    if (!d || d.gone) return false;
    this.#busy = true;
    if (!hard && !d.loose) {
      d.loose = true;
      d.swing = 0.12;
      return false;
    }
    if (!hard) return false;
    d.gone = true;
    return true;
  }

  isGone(node: string): boolean {
    return this.#doors.get(node)?.gone ?? false;
  }

  mend(): void {
    for (const d of this.#doors.values()) Object.assign(d, { want: 0, loose: false, swing: 0, speed: 0, gone: false });
    this.#busy = true;
  }

  /**
   * `across`, `surge` = acceleration of the vehicle to the right and forwards, m/s². Calls `move` with the angle in radians, 0 = shut.
   * Returns whether anything on it still moves.
   */
  update(dt: number, across: number, surge: number, move: (node: string, angle: number) => void): boolean {
    if (!this.#busy) return false;
    let busy = false;
    for (const d of this.#doors.values()) {
      if (d.gone) continue;
      d.open = approach(d.open, d.want, SPEED * dt);
      if (d.loose && d.want === 0) {
        // Left doors swing out in a right-hand curve; everything slams shut under the brakes because it hangs at its front edge.
        const right = d.node.endsWith('r'), push = d.node === 'bonnet' ? 1.5 - surge * 0.15 : d.node === 'boot' ? 2 + surge * 0.3 : (right ? -across : across) * 0.7 + surge * 0.6;
        d.speed += (push - d.swing * 2.5) * dt * 3;
        d.speed *= Math.exp(-1.6 * dt);
        d.swing += d.speed * dt;
        const [low, high] = [0.05, d.node === 'bonnet' ? 0.5 : 0.95];
        if (d.swing < low || d.swing > high) {
          d.swing = clamp(d.swing, low, high);
          d.speed *= -0.35;
        }
      }
      if (d.loose || Math.abs(d.open - d.want) > 0.001) busy = true;
      move(d.node, Math.max(d.open, d.loose ? d.swing : 0) * WIDE);
    }
    this.#busy = busy;
    return busy;
  }
}
