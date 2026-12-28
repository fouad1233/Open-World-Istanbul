import type { AudioBus } from '@contracts';
import { clamp } from '@core/math/scalar.ts';

/** What is left of a sound behind walls or windows. */
export interface Left { gain: number; /** Treble, Hz. */ cutoff: number }

/** What walls or the body of a vehicle do to sounds. */
export interface Muffle {
  /** Metres around the listener that are inside. */
  near: number;
  /** `own`: the sound belongs to the room or the vehicle the listener sits in. Null: it arrives as it is. */
  left(id: string, own: boolean, bus: AudioBus): Readonly<Left> | null;
}

/** The longest beginning of an id wins. Gain and treble while the radio plays, then without it. */
type Rule = readonly [beginning: string, gain: number, cutoff: number, quietGain?: number, quietCutoff?: number];

/**
 * The own car from the seat. A song has its melody and its voices between 300 and 3000 Hz: there the car keeps silent while the radio plays.
 * What is left of the engine is a hum below 200 Hz. With the radio off it comes closer.
 */
const OWN: readonly Rule[] = [
  ['', 0.8, 2500],
  ['engine.', 0.66, 170, 1.1, 420],
  ['tyre.', 1, 260, 2.4, 500], ['tyre.skid', 0.5, 1100],
  ['wind.', 0.8, 300, 1.9, 600],
  ['vehicle.gear', 0.9, 1100], ['vehicle.reverse-whine', 0.3, 500], ['vehicle.starter', 0.6, 1500],
  ['vehicle.blowoff', 0.2, 900], ['vehicle.backfire', 0.3, 500],
  ['weather.rain-roof', 0.35, 1600, 0.6, 2500],
];
/** The street through closed windows: what warns comes through, traffic and weather are a dull murmur, all the rest stays outside. */
const STREET: readonly Rule[] = [
  ['', 0, 200],
  ['horn.', 1.3, 2600], ['siren.', 1.3, 2600], ['vehicle.alarm', 0.4, 1200], ['rail.tram-bell', 0.5, 1800],
  ['crash.', 0.8, 2200], ['impact.', 0.6, 1800], ['weapon.', 0.7, 1800],
  ['engine.', 0.12, 220, 0.2, 350], ['tyre.', 0.08, 250, 0.15, 400], ['ambience.traffic', 0.12, 200, 0.2, 300],
  ['weather.rain', 0.08, 500, 0.15, 800], ['weather.wind', 0.1, 220, 0.2, 350], ['weather.thunder', 0.5, 400],
];

const find = (rules: readonly Rule[], id: string): Rule => rules.reduce((best, r) => (id.startsWith(r[0]) && r[0].length >= best[0].length ? r : best));
/** Seconds in which the door shuts the street out, and in which the car makes room for the radio. */
const SHUT = 0.25, ROOM = 0.5;

/** A car with closed windows. */
export class Cabin implements Muffle {
  readonly near = 0;
  readonly #rules = [new Map<string, Rule>(), new Map<string, Rule>()] as const;
  readonly #left: Left = { gain: 1, cutoff: 20000 };
  /** 0..1: how far the door is shut, how much the radio plays. */
  #shut = 0;
  #radio = 0;

  /** Call for every picture while the listener sits in the car; `opened` when he gets in. */
  update(dt: number, radio: boolean): void {
    this.#shut += (1 - this.#shut) * Math.min(1, dt / SHUT);
    this.#radio += (Number(radio) - this.#radio) * Math.min(1, dt / ROOM);
  }
  opened(): void {
    this.#shut = 0;
  }

  /** The same object every time. */
  left(id: string, own: boolean, bus: AudioBus): Readonly<Left> | null {
    if (bus === 'voice') return null;
    const known = this.#rules[own ? 0 : 1];
    let rule = known.get(id);
    if (!rule) known.set(id, (rule = find(own ? OWN : STREET, id)));
    const [, gain, cutoff, quietGain = gain, quietCutoff = cutoff] = rule, r = this.#radio;
    this.#left.gain = 1 + (quietGain + (gain - quietGain) * r - 1) * this.#shut;
    this.#left.cutoff = 20000 * ((quietCutoff * (cutoff / quietCutoff) ** r) / 20000) ** this.#shut;
    return this.#left;
  }
}

/** Warnings are heard over any wind. */
const LOUD = 0.4;

/**
 * A motorbike, a cabrio, a racing car without a roof: nothing stands between the ears and the street, but the wind of the own speed blows its
 * murmur away. At a red light the city is back.
 */
export class OpenRide implements Muffle {
  readonly near = 0;
  readonly #left: Left = { gain: 1, cutoff: 20000 };
  /** What the wind leaves of the murmur. */
  #murmur = 1;

  update(speed: number): void {
    this.#murmur = 1 - 0.85 * clamp((speed - 4) / 14, 0, 1);
  }

  left(id: string, own: boolean, bus: AudioBus): Readonly<Left> | null {
    if (own || bus === 'voice' || find(STREET, id)[1] >= LOUD) return null;
    this.#left.gain = /^(engine|tyre)\./.test(id) ? Math.sqrt(this.#murmur) : this.#murmur;
    return this.#left;
  }
}
