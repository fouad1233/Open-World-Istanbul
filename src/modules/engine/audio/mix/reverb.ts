import { impulseResponse, SPACES, type Space } from './impulse.ts';

/** Seconds to walk from one space into the next. */
const CROSSFADE = 0.5;

interface Hall { space: Space; convolver: ConvolverNode; level: GainNode; until: number }

/** One convolver per audible space, at most two while they cross over. Outdoors in the open there is none at all. */
export class Reverb {
  readonly input: GainNode;
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #responses = new Map<Space, AudioBuffer>();
  #halls: Hall[] = [];
  #space: Space = 'open';

  constructor(ctx: BaseAudioContext, output: AudioNode) {
    this.#ctx = ctx;
    this.#out = output;
    this.input = ctx.createGain();
  }

  get space(): Space {
    return this.#space;
  }

  set(space: Space): void {
    if (space === this.#space) return;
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
    const convolver = this.#ctx.createConvolver(), level = this.#ctx.createGain();
    convolver.normalize = false;
    convolver.buffer = this.#response(space);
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

  #response(space: Exclude<Space, 'open'>): AudioBuffer {
    let b = this.#responses.get(space);
    if (!b) {
      const [l, r] = impulseResponse(SPACES[space], this.#ctx.sampleRate, space);
      b = this.#ctx.createBuffer(2, l.length, this.#ctx.sampleRate);
      b.copyToChannel(l as Float32Array<ArrayBuffer>, 0);
      b.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
      this.#responses.set(space, b);
    }
    return b;
  }
}
