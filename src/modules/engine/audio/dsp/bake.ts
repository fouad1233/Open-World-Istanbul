import type { SoundId } from '@contracts/ext/audio.ts';
import { recipes } from '../recipes/index.ts';
import { normalise } from './level.ts';
import { Sketch } from './sketch.ts';

export interface Baked { channels: Float32Array[]; sampleRate: number }

/** Draws one take of a sound. 5-300 ms of work: runs in a worker, see `jobs/bake.ts`. */
export function bake(id: string, variant: number): Baked {
  const r = recipes[id as SoundId];
  if (!r?.draw) throw new Error(`No recipe for sound "${id}"`);
  const s = new Sketch(r.rate ?? 48000, r.seconds, { loop: r.loop, stereo: r.stereo, seed: `${id}/${variant}` });
  r.draw(s, variant);
  normalise(s.channels, s.rate, r.level, s.loop);
  return { channels: s.channels, sampleRate: s.rate };
}
