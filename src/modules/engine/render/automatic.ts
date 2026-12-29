import type { QualityLevel } from '@contracts';
import { Calibration, type Fit, roomFor } from './calibration.ts';
import { type Answer, Attempt, BELIEF, DOUBT, keep, recall, restore } from './fit-memory.ts';
import { type Circumstances, Governor } from './governor.ts';
import { LEVELS } from './quality.ts';

/** Pictures a search goes on in plain sight: where there is a loading screen it is there by then. */
const GRACE = 60;
/** Milliseconds of play after which the governor holds the pace although the street never stood: a flight, or a view shorter than the street. */
const AWAKE = 60000;
/** Milliseconds of play one picture can stand for: a tab that was hidden for an hour is no hour of play. */
const LONGEST = 1000;

/** What the automatic quality knows about the game, and what it may ask of it. `RenderSystem` is one, the simulated device of the tests another. */
export interface Stage {
  /** Name of the graphics card. */
  readonly card: string;
  /** The card has a clock of its own. */
  readonly clock: boolean;
  /** The card has reached its highest speed. */
  readonly full: boolean;
  /** No graphics card at all: nothing to look for. */
  readonly software: boolean;
  readonly handheld: boolean;
  /** Nobody has chosen a preset. */
  readonly automatic: boolean;
  /** Pictures a second the player wants, 60 at most. */
  readonly wish: number;
  /** Milliseconds a picture has on this screen. */
  readonly goalMs: number;
  /** A loading screen hides the picture. */
  readonly covered: boolean;
  /** The pictures come slowly on purpose, see `app/pace.ts`: that says nothing about the machine. */
  readonly rests: boolean;
  /** All shaders of the preset are there. */
  readonly complete: boolean;
  /** The street around the camera is there. */
  readonly stands: boolean;
  /** Milliseconds since 1970. */
  readonly now: number;
  /** What the governor shall know about the last picture besides its times. */
  circumstances(): Circumstances;
  /** Pixels of the scene in this window. */
  pixels(level: QualityLevel, scale: number): number;
  /** Draw with this preset from now on. */
  take(level: QualityLevel): void;
  /** `scale` has changed. */
  resize(): void;
  /** A search begins or is over. */
  measuring(on: boolean): void;
  log(line: string): void;
}

const richer = (a: QualityLevel, b: QualityLevel): boolean => LEVELS.indexOf(a) > LEVELS.indexOf(b);

/**
 * The preset nobody has chosen. Takes what is known for this card and this wish, or looks for it behind the loading screen (`Calibration`), then holds
 * the pace (`Governor`) and writes down what was learned. What was measured stays in the memory until its time is over; everything else is a doubt
 * of a few days, so that the card is measured at the next chance.
 */
export class Automatic {
  readonly #stage: Stage;
  #governor: Governor;
  /** Only on the first start with this graphics card, and after another wish for the frame rate. */
  #search: { calibration: Calibration; attempt: Attempt } | undefined;
  #weighing = false;
  /** What was found for the present wish, now or at an earlier start. */
  #answer: Answer | undefined;
  #grace = GRACE;
  /** The street stood once since the start, or there was play enough without it. */
  #awake = false;
  #played = 0;

  constructor(stage: Stage, guess: { level: QualityLevel; max: QualityLevel }) {
    this.#stage = stage;
    this.#governor = new Governor(guess.level, guess.max);
  }

  get level(): QualityLevel {
    return this.#search?.calibration.level ?? this.#governor.level;
  }

  get scale(): number {
    return this.#search?.calibration.scale ?? this.#governor.scale;
  }

  /** The scene may get more pixels than the preset usually has. */
  get spare(): boolean {
    return (this.#search?.calibration.scale ?? this.#governor.most) > 1;
  }

  get searching(): boolean {
    return !!this.#search;
  }

  /** The city stands and has its shaders: this picture is weighed. */
  get weighing(): boolean {
    return this.#weighing;
  }

  get fit(): Fit | undefined {
    return this.#answer;
  }

  /** Steps taken because the device throttles, for reports. */
  get heat(): string {
    return this.#governor.heat;
  }

  /** The wish is new: takes what is known for it, or begins to look for it. `level` may be another one afterwards. */
  follow(): void {
    this.#breakOff();
    const stage = this.#stage, { level, max } = this.#governor;
    this.#answer = undefined;
    if (stage.automatic && !stage.software) {
      this.#answer = recall(stage.card, stage.wish, max, (l) => stage.pixels(l, 1), stage.now);
      if (this.#answer) this.#obey(this.#answer);
      else {
        const room = roomFor(stage.handheld ? 0 : 1000 / stage.wish);
        this.#search = {
          calibration: new Calibration(level, max, stage.clock ? { room, pixels: (l, s) => stage.pixels(l, s) } : undefined),
          attempt: new Attempt(stage.card, stage.wish),
        };
      }
    }
    // Also when the preset stays the same: a search begins with the usual pixels, whatever the governor has made of them.
    stage.resize();
    stage.measuring(!!this.#search);
  }

  /** Another preset is drawn, whoever wanted it. */
  renew(): void {
    this.#governor.renew();
  }

  /** The card is gone, and nothing can be measured any more. */
  lost(): void {
    this.#search?.attempt.fail(this.#stage.now);
    this.#close();
  }

  /** Somebody closes the page or loads it again: no crash, so the next start may measure. */
  leave(): void {
    this.#search?.attempt.breakOff(this.#stage.now);
  }

  /** Once per picture, before it is drawn: what is known about the last one. `gpuMs` = 0: nothing. */
  picture(intervalMs: number, gpuMs: number): void {
    const stage = this.#stage;
    if (stage.covered) this.#grace = 0;
    if (!stage.automatic) return;
    if (this.#search) this.#weigh(this.#search, intervalMs, gpuMs);
    else if (!this.#rests(intervalMs)) this.#govern(intervalMs, gpuMs);
  }

  /** Slow pictures while the city is being built are no fault of the card. */
  #rests(intervalMs: number): boolean {
    const stage = this.#stage;
    this.#awake ||= stage.stands;
    if (stage.covered || stage.rests) return true;
    if (!this.#awake) this.#awake = (this.#played += Math.min(intervalMs, LONGEST)) > AWAKE;
    return !this.#awake;
  }

  #govern(intervalMs: number, gpuMs: number): void {
    const stage = this.#stage, governor = this.#governor, before = governor.level, change = governor.frame(intervalMs, gpuMs, stage.circumstances());
    if (change === 'scale') stage.resize();
    if (change === 'better' && !this.#answer?.pixels) {
      stage.log(`quality ${governor.better} from the next start on`);
      this.#doubt(governor.better!);
    }
    if (change !== 'level') return;
    const { level } = governor;
    stage.log(`quality is now ${level}`);
    if (richer(before, level)) this.#doubt(level);
    // The poorer one was no faster. What a search has found holds again; a guess has only been proved too slow, and the poorer one stays noted.
    else if (this.#answer?.pixels && this.#answer.level === level) {
      this.#answer = { ...this.#answer, held: true };
      restore(stage.card, stage.wish, this.#answer);
      governor.hold();
    }
    stage.take(level);
  }

  #doubt(level: QualityLevel): void {
    keep(this.#stage.card, this.#stage.wish, { level, scale: 1, ms: 0 }, DOUBT, this.#stage.now);
  }

  /** Behind a loading screen: measures as soon as the streets around stand and all shaders are there. */
  #weigh({ calibration, attempt }: { calibration: Calibration; attempt: Attempt }, intervalMs: number, gpuMs: number): void {
    const stage = this.#stage, before = calibration.level;
    if (!stage.covered && this.#grace-- <= 0) {
      // Whoever plays already must not be interrupted by one more preset, but gets back what was good.
      this.#breakOff();
      stage.measuring(false);
      if (this.level !== before) stage.take(this.level);
      return;
    }
    this.#weighing = stage.complete && stage.stands;
    if (!this.#weighing) return;
    attempt.begin(before, stage.now);
    if (calibration.frame(intervalMs, gpuMs, stage.goalMs, stage.full)) {
      stage.resize();
      if (calibration.level !== before) {
        attempt.begin(calibration.level, stage.now);
        stage.take(calibration.level);
      }
    }
    if (!calibration.done) return;
    const { level, scale, ms } = calibration, measured = ms > 0 || !stage.clock;
    this.#close();
    this.#answer = attempt.end({ level, scale, ms, ...(measured && { pixels: Math.round(stage.pixels(level, 1)) }) }, measured ? BELIEF : DOUBT, stage.now);
    this.#obey(this.#answer);
    stage.log(`quality ${level} at ${Math.round(scale * 100)} %, ${ms ? `${ms.toFixed(1)} ms per picture at full speed` : 'card without a clock'}, for ${stage.wish} pictures a second`);
  }

  /** Nobody waits for the answer any more. */
  #breakOff(): void {
    if (!this.#search) return;
    const { calibration, attempt } = this.#search;
    attempt.breakOff(this.#stage.now);
    this.#search = undefined;
    this.#weighing = false;
    this.#obey({ level: calibration.safe, scale: 1, ms: 0 });
  }

  #close(): void {
    this.#search = undefined;
    this.#weighing = false;
    this.#stage.measuring(false);
  }

  #obey({ level, scale, ms, held }: Fit & Pick<Answer, 'held'>): void {
    this.#governor = new Governor(level, this.#governor.max, ms ? scale : undefined);
    if (held) this.#governor.hold();
    this.#stage.resize();
  }
}
