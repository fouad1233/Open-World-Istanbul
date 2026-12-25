/** Every instrument by name. Stations ask for `createInstrument('ney', sampleRate)`. */
import { ToneInstrument, type ToneSpec } from './tone.ts';
import { Kit, partials, plucked, Sampler, tines, type SamplerSpec } from './sampler.ts';
import { PARTIALS } from './struck.ts';
import { recordedSpec } from './recorded.ts';
import { SeaBed } from './nature.ts';
import type { PluckSpec } from './pluck.ts';
import type { Instrument } from './types.ts';

const saw = (n: number): number => 1 / n;
const odd = (n: number): number => (n % 2 ? 1 / n : 0);
/** Harmonics rise to `peak`, then fall with the given power: reeds and brass. */
const reed = (peak: number, fall: number) => (n: number): number => (n <= peak ? 0.55 + (0.45 * n) / peak : (peak / n) ** fall);

const PLUCKS = {
  baglama: { course: 2, detune: 5, octaveBelow: 0.3, at: 0.13, hard: 0.86, rough: 0.35, sustain: 2.4, fade: 17, dull: 0.1, body: [[290, 2.2, 1.1], [620, 2.5, 0.7], [1350, 2, 0.5]], tick: 0.5, seconds: 2.4 },
  cura: { course: 2, detune: 7, at: 0.1, hard: 0.95, rough: 0.4, sustain: 1.7, fade: 18, dull: 0.06, body: [[480, 2.5, 1], [1100, 2, 0.8], [2600, 2, 0.4]], tick: 0.6, seconds: 1.8 },
  tambur: { course: 2, detune: 3, at: 0.17, hard: 0.66, rough: 0.22, sustain: 4.6, fade: 19, dull: 0.07, body: [[165, 2.5, 0.9], [350, 2.8, 1.1], [960, 3, 0.8]], tick: 0.25, seconds: 3.6 },
  oud: { course: 2, detune: 4, at: 0.2, hard: 0.5, rough: 0.4, sustain: 1.7, fade: 16, dull: 0.32, body: [[108, 3, 1.3], [215, 3, 1.1], [420, 2.5, 0.6]], tick: 0.35, seconds: 2 },
  kanun: { course: 3, detune: 5, at: 0.09, hard: 0.8, rough: 0.2, sustain: 3, fade: 15, dull: 0.12, body: [[380, 1.6, 0.8], [900, 1.8, 0.7], [2100, 1.6, 0.5]], tick: 0.35, seconds: 2.6 },
  cumbus: { course: 2, detune: 6, at: 0.12, hard: 0.85, rough: 0.35, sustain: 1.1, fade: 16, dull: 0.1, body: [[340, 4, 1.5], [780, 4, 1.2], [1900, 3, 0.8]], tick: 0.5, seconds: 1.3 },
  steelGuitar: { course: 1, detune: 0, at: 0.15, hard: 0.78, rough: 0.4, sustain: 3, fade: 15, dull: 0.16, body: [[105, 3, 1], [210, 2.5, 0.9], [400, 2, 0.5]], tick: 0.35, seconds: 2.6 },
  nylonGuitar: { course: 1, detune: 0, at: 0.22, hard: 0.5, rough: 0.25, sustain: 2.4, fade: 15, dull: 0.3, body: [[100, 3, 1.1], [205, 2.5, 0.9]], tick: 0.12, seconds: 2.4 },
  electricGuitar: { course: 1, detune: 0, at: 0.16, hard: 0.72, rough: 0.2, sustain: 5, fade: 20, dull: 0.1, body: [], pickup: 0.23, tick: 0.12, seconds: 3.4 },
  electricBaglama: { course: 2, detune: 7, octaveBelow: 0.2, at: 0.11, hard: 0.9, rough: 0.2, sustain: 3.6, fade: 20, dull: 0.07, body: [], pickup: 0.12, tick: 0.25, seconds: 2.6 },
  electricBass: { course: 1, detune: 0, at: 0.24, hard: 0.55, rough: 0.12, sustain: 2.6, fade: 26, dull: 0.38, body: [], pickup: 0.3, cabinet: true, tick: 0.12, seconds: 2.6 },
  uprightBass: { course: 1, detune: 0, at: 0.3, hard: 0.28, rough: 0.15, sustain: 1.5, fade: 26, dull: 0.42, body: [[72, 2, 1], [130, 2, 0.8]], tick: 0.12, seconds: 1.8 },
} satisfies Record<string, PluckSpec>;

const pluckVoice = (id: keyof typeof PLUCKS, o: Partial<SamplerSpec>): SamplerSpec => ({ source: plucked(id, PLUCKS[id]), level: 1, poly: 8, release: 0.12, ...o });

const SAMPLERS: Record<string, SamplerSpec> = {
  baglama: pluckVoice('baglama', { poly: 1, vibrato: 9 }),
  baglamaStrum: pluckVoice('baglama', { poly: 6 }),
  cura: pluckVoice('cura', { poly: 1, vibrato: 8 }),
  oud: pluckVoice('oud', { poly: 1, vibrato: 14 }),
  kanun: pluckVoice('kanun', { release: 0.5 }),
  tambur: pluckVoice('tambur', { poly: 2, release: 0.3, vibrato: 16 }),
  cumbus: pluckVoice('cumbus', { poly: 1, vibrato: 10 }),
  santur: { source: partials('santur', PARTIALS.santur), level: 1, poly: 10, release: 0.6 },
  steelGuitar: pluckVoice('steelGuitar', { release: 0.08 }),
  nylonGuitar: pluckVoice('nylonGuitar', { release: 0.15 }),
  electricGuitar: pluckVoice('electricGuitar', { release: 0.06 }),
  leadGuitar: pluckVoice('electricGuitar', { poly: 1, vibrato: 22 }),
  electricBaglama: pluckVoice('electricBaglama', { poly: 1, vibrato: 12 }),
  electricBass: pluckVoice('electricBass', { poly: 1, release: 0.06, touch: 0.4 }),
  uprightBass: pluckVoice('uprightBass', { poly: 1, release: 0.1, vibrato: 7, touch: 0.4 }),
  rhodes: { source: tines, level: 1, poly: 12, release: 0.22, touch: 0.3 },
  piano: { source: partials('piano', PARTIALS.piano), level: 1, poly: 12, release: 0.2, touch: 0.5 },
  vibraphone: { source: partials('vibraphone', PARTIALS.vibraphone), level: 1, poly: 8, release: 0.8 },
  bells: { source: partials('bells', PARTIALS.bells), level: 0.8, poly: 8 },
  marimba: { source: partials('marimba', PARTIALS.marimba), level: 1, poly: 8 },
};

const TONES: Record<string, ToneSpec> = {
  // Winds
  ney: { wave: (n) => [0, 1, 0.5, 0.2, 0.07, 0.03][n] ?? 0, bright: (n) => [0, 0.75, 1, 0.55, 0.3, 0.16, 0.09, 0.05][n] ?? 0, level: 0.44, mono: true, attack: 0.09, release: 0.14, vibrato: { rate: 4.7, cents: 17, delay: 0.35, tremolo: 0.14 }, scoop: { cents: 55, time: 0.13 }, breath: { level: 0.34, q: 5, harmonic: 2, edge: 1.6 }, glide: 0.07 },
  clarinet: { wave: (n) => (n % 2 ? 1 / n ** 1.7 : 0.03 / n), bright: (n) => (n % 2 ? 1 / n ** 0.9 : 0.35 / n), level: 0.34, mono: true, attack: 0.035, release: 0.07, vibrato: { rate: 5.6, cents: 26, delay: 0.16, tremolo: 0.05 }, scoop: { cents: 60, time: 0.06 }, breath: { level: 0.05, q: 2, harmonic: 5, edge: 2 }, body: [[1500, 1.2, 5], [3200, 1.2, 3]], glide: 0.055 },
  zurna: { wave: reed(5, 1.1), bright: reed(9, 0.9), level: 0.21, mono: true, attack: 0.02, release: 0.05, vibrato: { rate: 6.2, cents: 22, delay: 0.12, tremolo: 0.06 }, scoop: { cents: 40, time: 0.05 }, body: [[1150, 2, 6], [3000, 2, 8]], glide: 0.04 },
  mey: { wave: (n) => (n % 2 ? 1 / n ** 1.2 : 0.4 / n ** 1.2), bright: (n) => (n % 2 ? 1 : 0.55) / n ** 0.75, level: 0.30, mono: true, attack: 0.08, release: 0.12, vibrato: { rate: 5, cents: 24, delay: 0.25, tremolo: 0.12 }, scoop: { cents: 70, time: 0.11 }, breath: { level: 0.07, q: 2, harmonic: 3 }, body: [[480, 1.5, 5], [1250, 1.5, 4], [3500, 0.8, -8]], glide: 0.08 },
  kaval: { wave: (n) => [0, 1, 0.35, 0.3, 0.1, 0.05][n] ?? 0, level: 0.44, mono: true, attack: 0.05, release: 0.1, vibrato: { rate: 5.2, cents: 20, delay: 0.25, tremolo: 0.12 }, breath: { level: 0.22, q: 6, harmonic: 3, edge: 2 }, glide: 0.05 },
  // Bows
  kemence: { wave: saw, bright: (n) => 1 / n ** 0.75, level: 0.29, mono: true, attack: 0.045, release: 0.07, vibrato: { rate: 5.8, cents: 24, delay: 0.14 }, breath: { level: 0.09, q: 1.2, harmonic: 6, edge: 2 }, body: [[480, 3, 5], [1050, 3, 6], [2700, 2, 5], [6500, 0.8, -9]], glide: 0.06 },
  violin: { wave: (n) => 1 / n ** 1.15, bright: (n) => 1 / n ** 0.85, level: 0.33, mono: true, attack: 0.06, release: 0.1, vibrato: { rate: 5.7, cents: 22, delay: 0.18, tremolo: 0.05 }, breath: { level: 0.05, q: 1, harmonic: 7, edge: 2 }, body: [[290, 3, 4], [460, 3, 4], [2600, 1.5, 4], [7000, 0.8, -8]], glide: 0.07 },
  strings: { wave: (n) => 1 / n ** 1.1, level: 0.46, mono: true, unison: 7, detune: 21, attack: 0.075, release: 0.16, vibrato: { rate: 5.4, cents: 9, delay: 0.2 }, scoop: { cents: 25, time: 0.06 }, body: [[320, 1.5, 3], [2700, 1.2, 4], [6500, 0.8, -7]], glide: 0.085 },
  stringPad: { wave: (n) => 1 / n ** 1.15, level: 0.43, mono: false, unison: 3, detune: 16, attack: 0.28, release: 0.45, body: [[320, 1.5, 3], [2700, 1.2, 2], [6000, 0.8, -7]] },
  // Bagpipe of the eastern Black Sea (two chanters side by side) and the small pear-shaped classical fiddle
  tulum: { wave: reed(3, 0.95), bright: reed(7, 0.9), level: 0.25, mono: true, unison: 2, detune: 16, attack: 0.012, release: 0.03, body: [[950, 2, 5], [2600, 2, 6], [6500, 0.8, -8]], glide: 0.008 },
  armudi: { wave: (n) => 1 / n ** 1.35, bright: (n) => 1 / n ** 0.95, level: 0.33, mono: true, attack: 0.075, release: 0.12, vibrato: { rate: 5.1, cents: 30, delay: 0.2, tremolo: 0.06 }, scoop: { cents: 45, time: 0.09 }, breath: { level: 0.1, q: 1.2, harmonic: 5, edge: 1.6 }, body: [[330, 3, 5], [900, 2.5, 5], [2100, 2, 3], [5000, 0.8, -10]], glide: 0.09 },
  // Reeds, brass, organ
  accordion: { wave: reed(3, 1.15), bright: reed(5, 1), level: 0.32, mono: false, unison: 3, detune: 24, attack: 0.035, release: 0.06, body: [[700, 1.2, 3], [2200, 1.4, 4], [5500, 0.8, -6]] },
  brass: { wave: (n) => 1 / n ** 1.9, bright: (n) => 1 / n ** 0.8, level: 0.51, mono: false, unison: 2, detune: 9, attack: 0.045, decay: 0.2, sustain: 0.75, release: 0.08, vibrato: { rate: 5.3, cents: 9, delay: 0.35 }, scoop: { cents: 45, time: 0.05 }, body: [[850, 1.2, 3], [6500, 0.8, -8]] },
  organ: { wave: (n) => ({ 1: 1, 2: 0.9, 3: 0.75, 4: 0.55, 6: 0.3, 8: 0.35 })[n] ?? 0, level: 0.39, mono: false, attack: 0.006, release: 0.03, breath: { level: 0.03, q: 1, harmonic: 8, edge: 5 } },
  comboOrgan: { wave: (n) => (n % 2 ? 1 / n ** 0.75 : 0.5 / n), level: 0.36, mono: false, attack: 0.004, release: 0.025, vibrato: { rate: 6.4, cents: 13, delay: 0 }, body: [[1800, 0.9, 5], [6500, 0.8, -8]] },
  // Synthesisers
  synthBass: { wave: saw, level: 0.72, mono: true, unison: 2, detune: 9, attack: 0.004, decay: 0.25, sustain: 0.7, release: 0.05, filter: { cutoff: 210, q: 1.6, env: 3.2, decay: 0.22, key: 0.6 }, glide: 0.05 },
  subBass: { wave: (n) => [0, 1, 0.28, 0.14, 0.05][n] ?? 0, level: 0.76, mono: true, attack: 0.006, decay: 0.4, sustain: 0.8, release: 0.06, glide: 0.06 },
  synthLead: { wave: (n) => 1 / n + (n % 2 ? 0.25 / n : 0), level: 0.47, mono: true, unison: 3, detune: 14, attack: 0.008, decay: 0.3, sustain: 0.75, release: 0.09, vibrato: { rate: 5.5, cents: 16, delay: 0.25 }, filter: { cutoff: 1500, q: 1.3, env: 1.6, decay: 0.35, key: 0.6 }, glide: 0.07 },
  moog: { wave: odd, level: 0.39, mono: true, unison: 2, detune: 7, attack: 0.01, decay: 0.4, sustain: 0.8, release: 0.08, vibrato: { rate: 5.8, cents: 20, delay: 0.2 }, filter: { cutoff: 900, q: 3, env: 2, decay: 0.4, key: 0.8 }, glide: 0.09 },
  synthPluck: { wave: saw, level: 0.99, mono: false, unison: 2, detune: 10, attack: 0.003, decay: 0.22, sustain: 0.05, release: 0.12, filter: { cutoff: 500, q: 1.8, env: 3.2, decay: 0.16, key: 0.6 } },
  synthStab: { wave: saw, level: 0.61, mono: false, unison: 4, detune: 26, attack: 0.005, decay: 0.35, sustain: 0.6, release: 0.12, filter: { cutoff: 1800, q: 0.9, env: 1.5, decay: 0.3, key: 0.3 } },
  warmPad: { wave: saw, level: 0.69, mono: false, unison: 3, detune: 22, attack: 0.6, release: 0.9, filter: { cutoff: 850, q: 0.8, env: 0, decay: 1, key: 0.3 } },
  // Club, hip-hop and jazz voices: a long falling 808, a squelching resonant line, tenor saxophone, air horn
  bass808: { wave: (n) => [0, 1, 0.4, 0.22, 0.12, 0.08, 0.05][n] ?? 0, level: 0.86, mono: true, attack: 0.002, decay: 1.6, sustain: 0.3, release: 0.07, scoop: { cents: -900, time: 0.045 }, glide: 0.13 },
  acid: { wave: saw, level: 0.54, mono: true, attack: 0.003, decay: 0.2, sustain: 0.55, release: 0.03, filter: { cutoff: 260, q: 8, env: 3.4, decay: 0.13, key: 0.5 }, glide: 0.06 },
  tenorSax: { wave: reed(4, 1.35), bright: reed(8, 1), level: 0.42, mono: true, attack: 0.04, release: 0.09, vibrato: { rate: 5, cents: 24, delay: 0.28, tremolo: 0.08 }, scoop: { cents: 85, time: 0.08 }, breath: { level: 0.13, q: 1, harmonic: 4, edge: 1.5 }, body: [[520, 1.5, 5], [1400, 1.5, 3], [5200, 0.8, -9]], glide: 0.05 },
  airhorn: { wave: reed(6, 0.8), level: 0.25, mono: false, unison: 3, detune: 30, attack: 0.012, release: 0.05, scoop: { cents: 180, time: 0.09 }, body: [[900, 2, 6], [2500, 2, 5]] },
  // Voices: vowels without words
  singer: { wave: (n) => 1 / n ** 1.15, bright: (n) => 1 / n ** 0.7, level: 0.55, mono: true, attack: 0.05, release: 0.09, vibrato: { rate: 5.5, cents: 32, delay: 0.24, tremolo: 0.06 }, scoop: { cents: 90, time: 0.08 }, breath: { level: 0.05, q: 0.8, harmonic: 6, edge: 3 }, formants: true, glide: 0.065 },
  wail: { wave: (n) => 1 / n ** 1.1, bright: (n) => 1 / n ** 0.65, level: 0.55, mono: true, attack: 0.065, release: 0.14, vibrato: { rate: 5.2, cents: 55, delay: 0.14, tremolo: 0.12 }, scoop: { cents: 170, time: 0.13 }, breath: { level: 0.07, q: 0.8, harmonic: 6, edge: 2 }, formants: true, glide: 0.11 },
  unisonMen: { wave: (n) => 1 / n ** 1.12, level: 0.55, mono: true, unison: 4, detune: 18, attack: 0.09, release: 0.18, vibrato: { rate: 5.1, cents: 16, delay: 0.3 }, scoop: { cents: 60, time: 0.1 }, formants: true, glide: 0.1 },
  choir: { wave: (n) => 1 / n ** 1.1, level: 0.64, mono: false, unison: 4, detune: 28, attack: 0.35, release: 0.5, breath: { level: 0.04, q: 0.8, harmonic: 5 }, formants: true },
  chop: { wave: (n) => 1 / n ** 0.8, level: 0.82, mono: true, unison: 2, detune: 10, attack: 0.008, decay: 0.2, sustain: 0.55, release: 0.05, scoop: { cents: 150, time: 0.05 }, breath: { level: 0.05, q: 0.8, harmonic: 6, edge: 5 }, formants: true, glide: 0.04 },
  horn: { wave: reed(4, 1.3), level: 0.41, mono: false, unison: 3, detune: 14, attack: 0.35, release: 0.5, breath: { level: 0.1, q: 0.8, harmonic: 3 }, body: [[320, 1.5, 5]] },
};

const KITS: Record<string, number> = { drums: 0.62, percussion: 0.62 };

export type InstrumentId = keyof typeof PLUCKS | 'baglamaStrum' | 'santur' | 'leadGuitar' | 'rhodes' | 'piano' | 'vibraphone' | 'bells' | 'marimba'
  | 'tambur' | 'tulum' | 'armudi' | 'wail' | 'unisonMen'
  | 'ney' | 'clarinet' | 'zurna' | 'mey' | 'kaval' | 'kemence' | 'violin' | 'strings' | 'stringPad' | 'accordion' | 'brass' | 'organ' | 'comboOrgan'
  | 'synthBass' | 'subBass' | 'synthLead' | 'moog' | 'synthPluck' | 'synthStab' | 'warmPad' | 'bass808' | 'acid' | 'tenorSax' | 'airhorn' | 'singer' | 'choir' | 'chop' | 'horn' | 'drums' | 'percussion' | 'sea';

export const INSTRUMENT_IDS = [...Object.keys(SAMPLERS), ...Object.keys(TONES), ...Object.keys(KITS), 'sea'] as InstrumentId[];

export function createInstrument(id: InstrumentId, sr: number): Instrument {
  const real = recordedSpec(id);
  if (real) return new Sampler(sr, real);
  if (SAMPLERS[id]) return new Sampler(sr, SAMPLERS[id]);
  if (TONES[id]) return new ToneInstrument(sr, id, TONES[id]);
  if (KITS[id]) return new Kit(sr, KITS[id]);
  if (id === 'sea') return new SeaBed(sr);
  throw new Error(`Unknown instrument "${id}"`);
}
