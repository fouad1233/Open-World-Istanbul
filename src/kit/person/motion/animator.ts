/** Plays clips on one person: what the legs do, what the upper body does on top, soft changes between all of it. */
import type { ClipId } from './clips/index.ts';
import { sampleClip, type Clip, type Foot } from './clip.ts';
import type { ClipLibrary } from './library.ts';
import { addPose, blendMasked, createPose, MASKS, ROOT, type BoneMask, type Pose } from './pose.ts';
import type { Rig } from './rig.ts';
import { Stride, type Gait } from './stride.ts';

export interface PlayOptions {
  /** Seconds of the soft change; default 0.22. */
  fade?: number;
  /** Playback rate; default 1. */
  rate?: number;
  /** Back to walking and standing after one round; clips that do not loop do that anyway. */
  once?: boolean;
  /** Phase to start at, 0..1. */
  from?: number;
  /** Keeps the last pose of a clip that ends, whatever usually follows: somebody who stays down. */
  hold?: boolean;
}

/** One clip that runs. */
class Track {
  clip: Clip | null = null;
  phase = 0;
  rate = 1;
  once = false;
  hold = false;
  done = false;

  start(clip: Clip, o: PlayOptions): void {
    this.clip = clip;
    this.phase = o.from ?? 0;
    this.rate = o.rate ?? 1;
    this.once = o.once ?? !clip.loop;
    this.hold = o.hold ?? false;
    this.done = false;
  }

  advance(dt: number, owner: Animator): void {
    const { clip } = this;
    if (!clip || this.done) return;
    const before = this.phase;
    let after = before + (dt * this.rate) / clip.seconds;
    if (this.once && after >= 1) {
      after = 1;
      this.done = true;
    }
    if (owner.onStep) for (const s of clip.steps) if (crossed(s.at, before, after)) owner.onStep(s.foot, clip.speed * this.rate);
    if (owner.onMark) for (const name in clip.marks) if (crossed(clip.marks[name]!, before, after)) owner.onMark(name, clip.id as ClipId);
    this.phase = clip.loop && !this.done ? after - Math.floor(after) : after;
  }
}

/** A moment at the very start of a clip counts as passed in its first frame. */
const crossed = (at: number, before: number, after: number): boolean => (at >= before && at < after) || at + 1 < after;

/**
 * Soft changes without playing two clips at once: at the moment of the change the difference between the old pose and
 * the new clip is kept and fades out on top of the new clip. It may be interrupted at any time without a jump.
 */
class Fade {
  readonly #old = createPose();
  readonly #first = createPose();
  #left = 0;
  #seconds = 1;

  begin(from: Pose, to: Pose, seconds: number): void {
    this.#old.set(from);
    this.#first.set(to);
    this.#left = this.#seconds = seconds;
  }

  apply(pose: Pose, dt: number): void {
    if (this.#left <= 0) return;
    this.#left -= dt;
    const t = Math.max(0, this.#left / this.#seconds);
    if (t > 0) addPose(pose, this.#old, this.#first, t * t * (3 - 2 * t));
  }
}

export class Animator {
  /** The finished pose of this frame; layers and IK may work on it before it is drawn. */
  readonly pose: Pose = createPose();
  readonly stride: Stride;
  /** A foot comes down: sound, dust. `speed` in metres per second. */
  onStep: ((foot: Foot, speed: number) => void) | null = null;
  /** Named moments of a clip: `strike`, `release`, `grab`, `sit`. */
  onMark: ((name: string, clip: ClipId) => void) | null = null;
  readonly #library: ClipLibrary;
  readonly #scale: number;
  readonly #body = new Track();
  readonly #upper = new Track();
  readonly #bodyFade = new Fade();
  readonly #upperFade = new Fade();
  /** Body before the live layers, upper body before the mask: what the next fade starts from. */
  readonly #bodyPose = createPose();
  readonly #upperPose = createPose();
  readonly #next = createPose();
  #mask: BoneMask = MASKS.upperBody;
  #upperWeight = 0;
  #upperGoal = 0;
  #upperSeconds = 0.2;

  constructor(library: ClipLibrary, rig: Rig, gait: Gait = { idle: 'idle', walk: 'walk', run: 'run', sprint: 'sprint' }) {
    this.#library = library;
    this.#scale = rig.scale / library.rig.scale;
    this.stride = new Stride(library, gait, this.#scale);
    this.stride.onStep = (foot, speed) => this.onStep?.(foot, speed);
    this.update(0);
  }

  /** Clip of the whole body, null = walking and standing. */
  get playing(): ClipId | null {
    return (this.#body.clip?.id as ClipId | undefined) ?? null;
  }

  get phase(): number {
    return this.#body.phase;
  }

  /** Clip on top of the legs, null = none or on its way out. */
  get playingUpper(): ClipId | null {
    return this.#upperGoal > 0 ? ((this.#upper.clip?.id as ClipId | undefined) ?? null) : null;
  }

  get upperPhase(): number {
    return this.#upper.phase;
  }

  /** Height of the seat above the model origin in the clip that plays, for this person: put the origin that far below the real seat. */
  get seat(): number {
    return (this.#body.clip?.seat ?? 0) * this.#scale;
  }

  /** True when a clip without a follower has ended and holds its last pose. */
  get finished(): boolean {
    return this.#body.done;
  }

  /** Whole body. The same clip again goes on, unless it had ended or `from` is given. */
  play(id: ClipId, o: PlayOptions = {}): void {
    const track = this.#body;
    if (track.clip?.id === id && track.clip.loop && !track.done && o.from === undefined) {
      track.rate = o.rate ?? track.rate;
      return;
    }
    track.start(this.#library.get(id), o);
    sampleClip(this.#next, track.clip!, track.phase);
    this.#bodyFade.begin(this.#bodyPose, this.#next, o.fade ?? 0.22);
  }

  /** Back to walking and standing. */
  release(fade = 0.25): void {
    if (!this.#body.clip) return;
    this.#body.clip = null;
    this.#body.done = false;
    this.stride.update(0, this.#next);
    this.#bodyFade.begin(this.#bodyPose, this.#next, fade);
  }

  /** On top of the legs: talking, phoning, aiming, drinking while walking. */
  playUpper(id: ClipId, o: PlayOptions & { mask?: BoneMask } = {}): void {
    const track = this.#upper, fade = o.fade ?? 0.22, visible = this.#upperWeight > 0.02;
    if (!(track.clip?.id === id && track.clip.loop && !track.done && o.from === undefined)) {
      track.start(this.#library.get(id), o);
      sampleClip(this.#next, track.clip!, track.phase);
      this.#upperFade.begin(visible ? this.#upperPose : this.#next, this.#next, fade);
    }
    this.#mask = o.mask ?? MASKS.upperBody;
    this.#upperGoal = 1;
    this.#upperSeconds = fade;
  }

  releaseUpper(fade = 0.25): void {
    this.#upperGoal = 0;
    this.#upperSeconds = fade;
  }

  update(dt: number): void {
    const { pose } = this, body = this.#body, upper = this.#upper;
    body.advance(dt, this);
    if (body.done && body.clip && !body.hold) this.#follow(body.clip);
    if (body.clip) sampleClip(pose, body.clip, body.phase);
    else this.stride.update(dt, pose);
    this.#bodyFade.apply(pose, dt);
    this.#bodyPose.set(pose);

    if (upper.clip) {
      upper.advance(dt, this);
      if (upper.done && this.#upperGoal > 0) {
        const next = upper.clip.next as ClipId | null;
        // `shoot` goes back to `aim`; a gesture ends.
        if (next && next !== 'idle' && next !== 'guard') this.playUpper(next, { fade: 0.12, mask: this.#mask });
        else this.releaseUpper();
      }
      const step = this.#upperSeconds > 0 ? dt / this.#upperSeconds : 1;
      this.#upperWeight += Math.max(-step, Math.min(step, this.#upperGoal - this.#upperWeight));
      if (this.#upperWeight <= 0 && this.#upperGoal === 0) upper.clip = null;
      else {
        sampleClip(this.#upperPose, upper.clip, upper.phase);
        this.#upperFade.apply(this.#upperPose, dt);
        const w = this.#upperWeight;
        blendMasked(pose, this.#upperPose, w * w * (3 - 2 * w), this.#mask);
      }
    }
    if (this.#scale !== 1) for (let i = ROOT; i < ROOT + 3; i++) pose[i] = pose[i]! * this.#scale;
  }

  #follow(clip: Clip): void {
    const next = clip.next as ClipId | null;
    if (clip.loop || next === 'idle') this.release();
    else if (next) this.play(next, { fade: 0.15 });
  }
}
