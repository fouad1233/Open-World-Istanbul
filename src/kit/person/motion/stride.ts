/** Idle, walk, run and sprint as one movement: the ground speed chooses the mix, the feet stay in step. */
import type { ClipLibrary } from './library.ts';
import type { ClipId } from './clips/index.ts';
import { sampleClip, type Clip, type Foot } from './clip.ts';
import { blendPose, createPose, type Pose } from './pose.ts';

/** How a person gets about. Clips may be left out: somebody with a cart never runs. */
export interface Gait {
  idle: ClipId;
  walk: ClipId;
  run?: ClipId;
  sprint?: ClipId;
}

const smooth = (a: number, b: number, v: number): number => {
  const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  return t * t * (3 - 2 * t);
};
/** Whole cycles after which every clip (1, 2, 3 or 4 cycles long) starts again. */
const ROUND = 12;

export class Stride {
  /** Metres per second over the ground; negative = backwards. */
  speed = 0;
  /** Called when a foot comes down. */
  onStep: ((foot: Foot, speed: number) => void) | null = null;
  readonly #library: ClipLibrary;
  readonly #scale: number;
  readonly #other = createPose();
  #gait: Gait;
  #moving: Clip[] = [];
  #idle: Clip;
  #cycle = 0;
  #rest = 0;

  /** `scale` = legs of this person divided by the legs of the library. */
  constructor(library: ClipLibrary, gait: Gait, scale: number) {
    this.#library = library;
    this.#scale = scale;
    this.#gait = gait;
    this.#idle = library.get(gait.idle);
    this.gait = gait;
  }

  get gait(): Gait {
    return this.#gait;
  }

  set gait(gait: Gait) {
    this.#gait = gait;
    this.#idle = this.#library.get(gait.idle);
    this.#moving = [gait.walk, gait.run, gait.sprint].filter((id) => id !== undefined).map((id) => this.#library.get(id));
  }

  /** Phase of the step: 0 = the left foot comes down, 0.5 = the right one. */
  get phase(): number {
    return this.#cycle % 1;
  }

  set phase(phase: number) {
    this.#cycle = phase - Math.floor(phase);
  }

  /** Starts a movement with this foot instead of in the middle of a step. */
  begin(foot: Foot): void {
    this.#cycle = foot === 'l' ? 0.5 : 0;
  }

  update(dt: number, out: Pose): void {
    const speed = Math.abs(this.speed) / this.#scale, walk = this.#moving[0]!, last = this.#moving.length - 1;
    this.#rest = (this.#rest + dt / this.#idle.seconds) % 1;
    // Two neighbours of the row walk - run - sprint.
    let i = 0;
    while (i < last && speed > this.#moving[i + 1]!.speed) i++;
    const a = this.#moving[i]!, b = this.#moving[Math.min(i + 1, last)]!;
    // Nobody jogs at half a walk: the change happens in the middle of the gap, quickly.
    const mix = a === b ? 0 : smooth(a.speed + (b.speed - a.speed) * 0.35, a.speed + (b.speed - a.speed) * 0.8, speed);
    const strideA = a.stride / a.cycles, strideB = b.stride / b.cycles, stride = strideA + (strideB - strideA) * mix;
    // Below a slow walk the steps get shorter by mixing in the standing pose, not slower without end.
    const go = smooth(0, walk.speed * 0.55, speed);
    const before = this.#cycle, turns = ((speed / (stride * (0.35 + 0.65 * go))) * dt) * (this.speed < 0 ? -1 : 1);
    this.#cycle = (((before + turns) % ROUND) + ROUND) % ROUND;
    if (go > 0.25 && this.onStep) this.#step(before, turns);

    if (go <= 0) {
      sampleClip(out, this.#idle, this.#rest);
      return;
    }
    sampleClip(out, a, this.#cycle / a.cycles);
    if (mix > 0) {
      sampleClip(this.#other, b, this.#cycle / b.cycles);
      blendPose(out, this.#other, mix);
    }
    if (go < 1) {
      sampleClip(this.#other, this.#idle, this.#rest);
      blendPose(out, this.#other, 1 - go);
    }
  }

  #step(before: number, turns: number): void {
    const from = Math.floor(before * 2), to = Math.floor((before + turns) * 2);
    if (from === to) return;
    // Forwards the half cycle that begins, backwards the one that ends.
    const half = turns > 0 ? to : from;
    this.onStep!((((half % 2) + 2) % 2) === 0 ? 'l' : 'r', Math.abs(this.speed));
  }
}
