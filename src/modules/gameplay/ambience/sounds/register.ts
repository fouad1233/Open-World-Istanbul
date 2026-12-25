import type { AudioService, JobService, SynthFactory } from '@contracts';
import '@contracts/ext/ambience.ts';
import type { Wave } from './dsp.ts';
import { RECIPES, type Recipe } from './recipes.ts';

/** Calls that must not sound the same twice in a row. */
const VARIANTS: Readonly<Record<string, number>> = { 'ambience.market-cry': 5, 'ambience.children': 3 };

function factory(recipe: Recipe, waves: readonly Wave[]): SynthFactory {
  const buffers = new WeakMap<Wave, AudioBuffer>();
  let next = 0;
  return (ac, out, opts) => {
    const wave = waves[next++ % waves.length]!;
    let buffer = buffers.get(wave);
    if (!buffer) {
      buffer = ac.createBuffer(1, wave.samples.length, wave.rate);
      buffer.copyToChannel(wave.samples, 0);
      buffers.set(wave, buffer);
    }
    const source = ac.createBufferSource(), gain = ac.createGain();
    source.buffer = buffer;
    source.loop = recipe.loop && opts.loop !== false;
    source.playbackRate.value = opts.rate ?? 1;
    source.connect(gain).connect(out);
    source.start(0, source.loop ? Math.random() * buffer.duration : 0);
    return {
      duration: source.loop ? undefined : buffer.duration,
      setParam: (name, value) => { if (name === 'intensity') gain.gain.setTargetAtTime(value, ac.currentTime, 0.2); },
      setRate: (rate) => source.playbackRate.setTargetAtTime(rate, ac.currentTime, 0.1),
      stop: (when) => source.stop(when),
    };
  };
}

/** Bakes every recipe in a worker, one after the other, and hands it to `audio` when it is ready. */
export async function registerSounds(audio: AudioService, jobs: JobService, alive: () => boolean): Promise<void> {
  for (const [name, recipe] of Object.entries(RECIPES)) {
    const waves: Wave[] = [];
    for (let variant = 0; variant < (VARIANTS[name] ?? 1) && alive(); variant++) waves.push(await jobs.run('ambience/bake', { name, variant }, { priority: -1 }));
    if (!alive()) return;
    audio.register(name, factory(recipe, waves));
  }
}
