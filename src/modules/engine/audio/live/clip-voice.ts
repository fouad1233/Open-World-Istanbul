import type { Cut } from '../dsp/clips.ts';
import { slide, type Voice } from './rig.ts';

/** Seconds after the end of a shot that still belong to it: a decoder may start the whole file a little late. */
const TAIL = 0.03;

/** Plays a stored sound. `intensity` turns it up: drizzle to downpour, simmer to boil. */
export function clipVoice(ctx: BaseAudioContext, output: AudioNode, { buffer, at, length }: Cut, loop: boolean, rate: number): Voice {
  const source = ctx.createBufferSource(), level = ctx.createGain();
  source.buffer = buffer;
  source.loop = loop;
  source.playbackRate.value = rate;
  source.connect(level).connect(output);
  if (loop) {
    source.loopStart = at;
    source.loopEnd = at + length;
    // Two listeners of the same loop must not hear the same moment.
    source.start(ctx.currentTime, at + Math.random() * length);
  } else source.start(ctx.currentTime, at, length + TAIL);
  source.onended = () => {
    source.disconnect();
    level.disconnect();
  };
  return {
    duration: loop ? undefined : length / rate + TAIL,
    setParam(name, value) {
      if (name === 'intensity') slide(level.gain, Math.max(0, value) ** 1.5, ctx.currentTime, 0.15);
    },
    setRate: (r) => slide(source.playbackRate, rate * r, ctx.currentTime, 0.06),
    stop: (when) => source.stop(Math.max(when, ctx.currentTime)),
  };
}
