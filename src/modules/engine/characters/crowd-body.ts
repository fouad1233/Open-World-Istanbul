/** Somebody of the crowd: which rows of the tables the shader reads. A few additions per frame. */
import { CLIPS, type ClipId } from '@kit/person/motion/index.ts';
import type { BodyClass } from './body-class.ts';
import { gaitAt, type Act, type Steps } from './acts.ts';
import type { CrowdClip, Motions } from './motions.ts';

/** Personal ways of walking and waiting are not worth a movement of their own while the arms do something else. */
const together = (lower: ClipId): ClipId => (/^(walk\.(brisk|tired|heels)|run\.jog|idle\.\w+)$/.test(lower) ? (lower.split('.')[0] as ClipId) : lower);

export class CrowdBody {
  /** The two rows to mix and the share of the second one. */
  rowA = 0;
  rowB = 0;
  share = 0;
  clip: CrowdClip | null = null;
  phase: number;
  readonly #motions: Motions;
  #fade = 0;
  #fadeSeconds = 1;
  #from = 0;

  constructor(motions: Motions, phase: number) {
    this.#motions = motions;
    this.phase = phase;
  }

  /** Phase of the step, 0 = the left foot comes down. */
  get step(): number {
    return this.clip ? (this.phase * this.clip.cycles) % 1 : 0;
  }

  /** Looks for the rows of what the body should do now. `from` = phase to go on at. False = still on their way. */
  wear(body: BodyClass, act: Act, upper: ClipId | null, steps: Steps, fade: number, from?: number): boolean {
    const lower = act.gait ? gaitAt(steps, act.ground) : act.clip, id = upper ? `${together(lower)}+${upper}` : lower, exact = this.#motions.rows(body, id), old = this.clip;
    // Until it is here something similar will do, but nothing that is played only once: it would be seen twice.
    const clip = exact ?? (CLIPS[lower].loop ? this.#motions.relative(body, id) : null);
    if (!clip || (!exact && clip === old)) return false;
    if (clip === old && from === undefined) return true;
    if (old) {
      this.#from = Math.round(this.rowA + this.share * (this.rowB - this.rowA));
      this.#fade = this.#fadeSeconds = Math.max(fade, 0.001);
    }
    // Feet stay in step from one gait to the next; idling starts anywhere.
    this.phase = from ?? (old && act.gait && old.speed > 0 && clip.speed > 0 ? this.step / clip.cycles : act.gait || clip.loop ? this.phase : 0);
    this.clip = clip;
    return exact !== null;
  }

  /** True when a clip that does not go on for ever has come to its end, or a loop to its beginning. */
  advance(dt: number, act: Act): boolean {
    const { clip } = this;
    if (!clip) return false;
    clip.used = this.#motions.now;
    const rate = act.gait ? (clip.speed > 0 ? act.ground / clip.speed : 1) : act.rate;
    let phase = this.phase + (dt * rate) / clip.seconds, ended = false;
    if (phase >= 1) {
      ended = true;
      phase = clip.loop ? phase % 1 : 1;
    } else if (phase < 0) phase += 1;
    this.phase = phase;
    const row = clip.row + phase * clip.frames, a = Math.floor(row);
    if (this.#fade > 0) {
      // While one movement turns into the next only whole rows are mixed: nobody sees that at a distance.
      this.#fade -= dt;
      const t = Math.max(0, this.#fade / this.#fadeSeconds);
      this.rowA = this.#from;
      this.rowB = Math.round(row);
      this.share = 1 - t * t * (3 - 2 * t);
    } else {
      this.rowA = a;
      this.rowB = Math.min(a + 1, clip.row + clip.frames);
      this.share = row - a;
    }
    return ended;
  }
}
