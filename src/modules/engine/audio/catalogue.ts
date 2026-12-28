import type { AudioBus } from '@contracts';
import type { SoundId } from '@contracts/ext/audio.ts';
import { live } from './live/index.ts';
import { recipes } from './recipes/index.ts';
import { PACK } from './samples/pack.ts';

/** How the mixer treats a sound. How it is made: `recipes/` (drawn into memory) or `live/` (follows the game). */
export interface SoundInfo {
  bus: AudioBus;
  /** Metres to half volume. */
  ref: number;
  /** Decides who keeps a voice when there are too many. 1 = normal. */
  weight: number;
  loop: boolean;
  /** Takes to choose from. */
  variants: number;
  /** Seconds; 0 = endless. */
  seconds: number;
  /** Loudness at arm's length in dB. */
  level: number;
  /** Random change of pitch of every start, share. */
  vary: number;
  /** Share sent to the reverb. */
  wet: number;
  /** Loops of the same id that may sound together. */
  most: number;
  /** dB the mixer adds. What frightens is loud already: it keeps its level while everything else was brought nearer to it. */
  trim: number;
  /** Shortest pause between two starts in seconds: closer together they are heard as one, only louder and hollow. */
  gap: number;
}

/** `level`: only for sounds that other modules bring along; the others have it from their recipe. */
type Rule = Partial<Omit<SoundInfo, 'loop' | 'variants' | 'seconds'>>;
const BASE: Rule = { bus: 'sfx', ref: 4, weight: 1, vary: 0, wet: 0.5, most: 2, trim: 0, gap: 0.08 };

/** The longest matching beginning wins; later fields override earlier ones. */
const RULES: ReadonlyArray<readonly [prefix: string, rule: Rule]> = [
  ['engine.', { bus: 'engine', ref: 7, weight: 1, wet: 0.35, most: 3 }],
  ['engine.jet', { ref: 60 }], ['engine.rotor', { ref: 40 }], ['engine.propeller', { ref: 25 }], ['engine.marine-diesel', { ref: 18 }],
  ['engine.f1', { ref: 18 }], ['engine.v1', { ref: 11 }], ['engine.v8', { ref: 10 }], ['engine.truck', { ref: 10 }], ['engine.bus', { ref: 9 }],
  ['engine.tram', { ref: 9 }], ['engine.train', { ref: 16 }], ['engine.metro', { ref: 12 }], ['engine.electric', { ref: 4 }],
  ['horn.', { ref: 10, weight: 2, wet: 0.7, trim: -6 }], ['horn.ferry', { ref: 90, weight: 3 }], ['horn.train', { ref: 45 }], ['horn.truck', { ref: 24 }],
  ['siren.', { ref: 28, weight: 2, wet: 0.7, trim: -6 }], ['vehicle.alarm', { trim: -6 }],
  ['tyre.', { bus: 'engine', ref: 6, weight: 0.8, wet: 0.3, most: 4 }], ['tyre.skid', { ref: 11, weight: 1.6, wet: 0.5 }],
  ['wind.', { bus: 'engine', wet: 0 }],
  ['crash.', { ref: 14, weight: 2.5, vary: 0.08, wet: 0.7, trim: -6.5, gap: 0.12 }],
  ['vehicle.', { ref: 4, vary: 0.03 }], ['vehicle.gear', { ref: 3, weight: 1.5 }], ['vehicle.gear-air', { ref: 6 }], ['vehicle.backfire', { ref: 10, weight: 1.5 }], ['vehicle.reverse-beep', { ref: 9, vary: 0 }],
  ['vehicle.indicator', { ref: 1, vary: 0, wet: 0 }], ['vehicle.bicycle-bell', { ref: 7 }],
  ['rail.', { ref: 12, weight: 1.5 }], ['rail.tram-bell', { trim: -9 }],
  ['step.', { ref: 3, weight: 0.8, vary: 0.05, gap: 0.1 }],
  ['body.', { ref: 3, vary: 0.06, gap: 0.2 }], ['body.cloth', { gap: 0.1 }], ['body.splash', { ref: 7 }],
  ['ambience.', { level: -25 }], ['ambience.market-cry', { level: -17 }], ['ambience.church-bell', { level: -19 }], ['radio.', { level: -27 }],
  ['weather.', { bus: 'ambience', ref: 30, weight: 2, wet: 0.1 }], ['weather.thunder', { ref: 900, weight: 4, vary: 0.1, wet: 0.5, gap: 1.5 }], ['weather.rain-roof', { wet: 0 }],
  ['water.', { bus: 'ambience', ref: 8, wet: 0.2 }], ['water.under', { wet: 0, weight: 3 }], ['water.splash', { ref: 5, vary: 0.08 }], ['water.drip', { ref: 5, vary: 0.15, wet: 1 }],
  ['animal.', { bus: 'ambience', ref: 6, vary: 0.05, wet: 0.5, gap: 0.2 }], ['animal.gull', { ref: 14 }], ['animal.crow', { ref: 12 }], ['animal.dog', { ref: 13 }], ['animal.dog-far', { ref: 60, gap: 4 }],
  ['animal.cat-purr', { ref: 0.8, vary: 0, wet: 0 }], ['animal.crickets', { vary: 0.02 }], ['animal.cicadas', { ref: 10, vary: 0.02 }],
  ['people.', { bus: 'ambience', ref: 7, wet: 0.5 }], ['people.construction', { ref: 22 }],
  ['weapon.', { ref: 25, weight: 3, vary: 0.04, wet: 1, trim: -8, gap: 0.05 }], ['weapon.explosion', { ref: 70, weight: 5, vary: 0.08, trim: -12.5 }],
  ['weapon.reload', { ref: 2, wet: 0.3 }], ['weapon.empty', { ref: 2, wet: 0.3 }], ['weapon.melee', { ref: 2, wet: 0.2 }], ['weapon.thrown', { ref: 2, wet: 0.2 }], ['weapon.whizz', { ref: 3, wet: 0.2 }],
  ['impact.', { ref: 5, weight: 1.2, vary: 0.1, trim: -5, gap: 0.05 }],
  ['ui.', { bus: 'ui', weight: 10, wet: 0, gap: 0.05 }],
  ['home.', { ref: 2, vary: 0.03, wet: 0.4, gap: 0.12 }],
];

const infos = new Map<string, SoundInfo>();
export function soundInfo(id: string): SoundInfo {
  let info = infos.get(id);
  if (!info) {
    const rule = Object.assign({}, BASE, ...RULES.filter(([p]) => id.startsWith(p)).sort((a, b) => a[0].length - b[0].length).map(([, r]) => r)) as Required<Rule>;
    // A recording that takes the place of a computed sound has its own number of takes and its own length.
    const r = recipes[id as SoundId], takes = PACK[id]?.takes, seconds = takes ? Math.max(...takes.map(([, length]) => length)) : (r?.seconds ?? 0);
    infos.set(id, (info = { ...rule, loop: r ? !!r.loop : id in live, seconds: r && !r.loop ? seconds : 0, variants: takes?.length ?? r?.variants ?? 1, level: r?.level ?? rule.level ?? -20 }));
  }
  return info;
}

/** Every sound of this module. */
export const SOUND_IDS: readonly string[] = [...Object.keys(live), ...Object.keys(recipes)].sort();
