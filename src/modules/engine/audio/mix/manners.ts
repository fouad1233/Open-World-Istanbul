import type { AudioBus } from '@contracts';

/**
 * The order of hearing: who steps back for whom. Speech comes first, then what the player does, then what is near and matters
 * (horn, siren, shot), then the radio, then the murmur of the city. Pure logic, no Web Audio.
 */

/** Seconds a one-shot may be late. A step or a shot that comes later belongs to nothing on the screen any more. */
export const PATIENCE = 0.3;
export const tooLate = (now: number, due: number): boolean => now > due + PATIENCE;

/** Two of the same noise closer together than this are heard as one, only twice as loud and hollow. */
const TWICE = 0.08;

/** Refuses the second of two equal noises, unless it is clearly louder than the first. */
export class Doubles {
  readonly #last = new Map<string, { at: number; gain: number }>();

  again(id: string, now: number, gain: number): boolean {
    const last = this.#last.get(id);
    if (last && now - last.at < TWICE && gain < last.gain * 2) return true;
    if (last) {
      last.at = now;
      last.gain = gain;
    } else this.#last.set(id, { at: now, gain });
    return false;
  }
}

export interface Scene {
  /** Somebody speaks. */
  speech: boolean;
  /** Something near is loud and important. */
  alarm: boolean;
  /** An explosion nearby has just begun. */
  blast: boolean;
  /** The player's own radio plays. */
  radio: boolean;
}

type Gains = Record<AudioBus, number>;
const FREE: Gains = { voice: 1, ui: 1, sfx: 1, engine: 1, music: 1, ambience: 1 };
/** Radio and city by 8 dB, the player's own things by 4. */
const FOR_SPEECH: Partial<Gains> = { sfx: 0.63, engine: 0.63, music: 0.4, ambience: 0.4 };
/** Ears need a moment after a blast. */
const FOR_BLAST: Partial<Gains> = { engine: 0.4, music: 0.3, ambience: 0.25 };
const FOR_ALARM: Partial<Gains> = { music: 0.6, ambience: 0.5 };
const FOR_RADIO: Partial<Gains> = { ambience: 0.6 };

/** Seconds everybody stays back after the last word or bang: between two shots of a burst the city must not pump. */
const HOLD = { speech: 0.3, alarm: 1.2, blast: 1 };

export class Manners {
  readonly gains: Gains = { ...FREE };
  #speech = -Infinity;
  #alarm = -Infinity;
  #blast = -Infinity;

  /** How loud each bus may be now; the same object every time. */
  update(now: number, s: Scene): Readonly<Gains> {
    if (s.speech) this.#speech = now;
    if (s.alarm) this.#alarm = now;
    if (s.blast) this.#blast = now;
    const speech = now - this.#speech <= HOLD.speech, alarm = now - this.#alarm <= HOLD.alarm, blast = now - this.#blast <= HOLD.blast;
    for (const bus of Object.keys(FREE) as AudioBus[]) {
      this.gains[bus] = Math.min(speech ? FOR_SPEECH[bus] ?? 1 : 1, alarm ? FOR_ALARM[bus] ?? 1 : 1, blast ? FOR_BLAST[bus] ?? 1 : 1, s.radio ? FOR_RADIO[bus] ?? 1 : 1);
    }
    return this.gains;
  }
}
