import type { Voice } from './rig.ts';

/** Plays a drawn sound. `intensity` turns it up and opens its treble: drizzle to downpour, simmer to boil. */
export function clipVoice(ctx: BaseAudioContext, output: AudioNode, buffer: AudioBuffer, loop: boolean, rate: number): Voice {
  const source = ctx.createBufferSource(), level = ctx.createGain();
  source.buffer = buffer;
  source.loop = loop;
  source.playbackRate.value = rate;
  source.connect(level).connect(output);
  // Two listeners of the same loop must not hear the same moment.
  source.start(ctx.currentTime, loop ? Math.random() * buffer.duration : 0);
  source.onended = () => {
    source.disconnect();
    level.disconnect();
  };
  return {
    duration: loop ? undefined : buffer.duration / rate,
    setParam(name, value) {
      if (name === 'intensity') level.gain.setTargetAtTime(Math.max(0, value) ** 1.5, ctx.currentTime, 0.15);
    },
    setRate: (r) => source.playbackRate.setTargetAtTime(rate * r, ctx.currentTime, 0.06),
    stop: (when) => source.stop(Math.max(when, ctx.currentTime)),
  };
}
