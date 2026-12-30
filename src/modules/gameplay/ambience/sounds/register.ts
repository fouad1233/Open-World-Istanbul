import type { AudioService, JobService, SynthFactory } from '@contracts';
import '@contracts/ext/ambience.ts';
import { decodeRecording } from '@kit/music/decode.ts';
import { ADHAN_FILE, ADHAN_ID } from '../adhan.ts';
import { PACK } from './pack.ts';
import { RECIPES, VARIANTS } from './recipes.ts';

/** A piece of a buffer, in seconds. */
interface Cut { buffer: AudioBuffer; at: number; length: number }

function factory(loop: boolean, cuts: readonly Cut[]): SynthFactory {
  let next = 0;
  return (ac, out, opts) => {
    const { buffer, at, length } = cuts[next++ % cuts.length]!, source = ac.createBufferSource(), gain = ac.createGain(), rate = opts.rate ?? 1;
    source.buffer = buffer;
    source.loop = loop && opts.loop !== false;
    source.playbackRate.value = rate;
    source.connect(gain).connect(out);
    if (source.loop) {
      source.loopStart = at;
      source.loopEnd = at + length;
      source.start(0, at + Math.random() * length);
    } else source.start(0, at, length);
    return {
      duration: source.loop ? undefined : length / rate,
      setParam: (name, value) => { if (name === 'intensity') gain.gain.setTargetAtTime(value, ac.currentTime, 0.2); },
      setRate: (r) => source.playbackRate.setTargetAtTime(rate * r, ac.currentTime, 0.1),
      stop: (when) => source.stop(when),
    };
  };
}

/** One file made by `tools/sounds/pack.mjs`; it holds the takes of many sounds. */
async function fetchFile(file: string, rate: number): Promise<AudioBuffer> {
  const answer = await fetch(new URL(`${import.meta.env.BASE_URL}sounds/${file}.mp3`, document.baseURI), { priority: 'high' });
  if (!answer.ok) throw new Error(`sounds/${file}.mp3: ${answer.status}`);
  return decodeRecording(await answer.arrayBuffer(), rate);
}

/** Hands every sound to `audio`. Only without its file a worker draws it. */
export async function registerSounds(audio: AudioService, jobs: JobService, alive: () => boolean): Promise<void> {
  const files = new Map<string, Promise<AudioBuffer | null>>();
  for (const { file, rate } of Object.values(PACK)) if (!files.has(file)) files.set(file, fetchFile(file, rate).catch(() => null));
  for (const [name, recipe] of Object.entries(RECIPES)) {
    const place = PACK[name], buffer = place && (await files.get(place.file));
    let cuts: Cut[] | null = buffer ? place.takes.map(([at, length]) => ({ buffer, at, length })) : null;
    if (!cuts) {
      cuts = [];
      for (let variant = 0; variant < (VARIANTS[name] ?? 1) && alive(); variant++) {
        const { samples, rate } = await jobs.run('ambience/bake', { name, variant }, { priority: -1 }), buffer = new AudioBuffer({ length: samples.length, sampleRate: rate });
        buffer.copyToChannel(samples, 0);
        cuts.push({ buffer, at: 0, length: buffer.duration });
      }
    }
    if (!alive()) return;
    audio.register(name, factory(recipe.loop, cuts));
  }
  if (!ADHAN_FILE) return;
  const buffer = await fetchFile(ADHAN_FILE, 16000);
  if (alive()) audio.register(ADHAN_ID, factory(false, [{ buffer, at: 0, length: buffer.duration }]));
}
