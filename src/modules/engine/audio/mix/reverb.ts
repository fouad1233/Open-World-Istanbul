import { SPACES, type Space } from './impulse.ts';

/** Draws the two channels of the echo of a space; that takes too long for the main thread. */
export type DrawEcho = (space: Exclude<Space, 'open'>, rate: number) => Promise<readonly [Float32Array, Float32Array]>;

/** Seconds to walk from one space into the next. */
const CROSSFADE = 0.5;

interface Hall { space: Space; convolver: ConvolverNode; level: GainNode; until: number }

/** Without `draw` (phones) there is no echo and no convolver at all. One convolver per audible space, at most two while they cross over. Outdoors in the open there is none at all. */
export class Reverb {
  readonly input: GainNode;
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #draw: DrawEcho | null;
  readonly #responses = new Map<Space, AudioBuffer>();
  readonly #coming = new Set<Space>();
  #halls: Hall[] = [];
  #space: Space = 'open';

  constructor(ctx: BaseAudioContext, output: AudioNode, draw: DrawEcho | null) {
    this.#draw = draw;
    this.#ctx = ctx;
    this.#out = output;
    this.input = ctx.createGain();
  }

  get space(): Space {
    return this.#space;
  }

  set(space: Space): void {
    if (space === this.#space || !this.#draw) return;
    this.#space = space;
    const now = this.#ctx.currentTime;
    for (const h of this.#halls) {
      h.level.gain.setTargetAtTime(0, now, CROSSFADE / 3);
      h.until = now + CROSSFADE * 2;
    }
    if (space === 'open') return;
    const back = this.#halls.find((h) => h.space === space);
    if (back) {
      back.level.gain.setTargetAtTime(SPACES[space].wet, now, CROSSFADE / 3);
      back.until = Infinity;
      return;
    }
    const response = this.#responses.get(space);
    // Without its echo a space sounds like the open for a moment.
    if (response) this.#enter(space, response);
    else void this.prepare(space);
  }

  /** Draws the echo of a space ahead of time. */
  async prepare(space: Exclude<Space, 'open'>): Promise<void> {
    if (!this.#draw || this.#responses.has(space) || this.#coming.has(space)) return;
    this.#coming.add(space);
    try {
      const [l, r] = await this.#draw(space, this.#ctx.sampleRate), b = this.#ctx.createBuffer(2, l.length, this.#ctx.sampleRate);
      b.copyToChannel(l as Float32Array<ArrayBuffer>, 0);
      b.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
      this.#responses.set(space, b);
      if (this.#space === space) this.#enter(space, b);
    } finally {
      this.#coming.delete(space);
    }
  }

  #enter(space: Exclude<Space, 'open'>, response: AudioBuffer): void {
    const now = this.#ctx.currentTime, convolver = this.#ctx.createConvolver(), level = this.#ctx.createGain();
    convolver.normalize = false;
    convolver.buffer = response;
    level.gain.value = 0;
    level.gain.setTargetAtTime(SPACES[space].wet, now, CROSSFADE / 3);
    this.input.connect(convolver).connect(level).connect(this.#out);
    this.#halls.push({ space, convolver, level, until: Infinity });
  }

  /** Call now and then: takes spaces out of the graph that can no longer be heard. */
  sweep(): void {
    const now = this.#ctx.currentTime;
    this.#halls = this.#halls.filter((h) => {
      if (h.until > now) return true;
      this.input.disconnect(h.convolver);
      h.convolver.disconnect();
      h.level.disconnect();
      return false;
    });
  }
}
