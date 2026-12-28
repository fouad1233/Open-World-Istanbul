import type { AnimationId } from '@contracts';
import type { TransitPassage } from '@contracts/ext/boarding.ts';
import type { Place } from './boarding.ts';

/** Metres per second through a door, and seconds until somebody gives up in front of a closed one. */
const PACE = 1.9, PATIENCE = 12;

/** The way through the door of a tram, a train or a ferry: along the corners the timetable gives, in the frame of whatever moves. */
export class Crossing {
  readonly passage: TransitPassage;
  readonly #from: Place = { x: 0, y: 0, z: 0, yaw: 0 };
  readonly #to: Place = { x: 0, y: 0, z: 0, yaw: 0 };
  #corner = 0;
  /** 0..1 between two corners. */
  #share = 0;
  #waited = 0;

  constructor(passage: TransitPassage) {
    this.passage = passage;
  }

  /** `wait` = in front of the closed door, `gone` = it did not open. */
  step(dt: number, hold: (at: Place, clip: AnimationId) => void): 'going' | 'wait' | 'there' | 'gone' {
    const { passage: p } = this, a = this.#from, b = this.#to, open = p.keep();
    // As far as the door, and no further while it is shut.
    if (!open && this.#corner === 1) {
      p.corner(1, a);
      hold(a, 'idle');
      return (this.#waited += dt) > PATIENCE ? 'gone' : 'wait';
    }
    let left = dt * PACE;
    while (this.#corner < p.corners - 1) {
      p.corner(this.#corner, a);
      p.corner(this.#corner + 1, b);
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), rest = d * (1 - this.#share);
      if (rest > left) {
        const k = (this.#share += left / d), yaw = Math.atan2(-dx, -dz);
        hold({ x: a.x + dx * k, y: a.y + (b.y - a.y) * k, z: a.z + dz * k, yaw }, 'walk');
        return 'going';
      }
      left -= rest;
      this.#corner++;
      this.#share = 0;
      if (!open && this.#corner === 1) break;
    }
    if (this.#corner < p.corners - 1) return 'going';
    p.corner(p.corners - 1, b);
    hold(b, 'idle');
    return 'there';
  }

  /** The place where it ends. */
  end(out: Place): Place {
    return this.passage.corner(this.passage.corners - 1, out);
  }
}
