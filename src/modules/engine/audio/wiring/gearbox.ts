import type { Vehicle, VehicleClass, VehicleDef } from '@contracts';
import type { SoundId } from '@contracts/ext/audio.ts';

/** `none`: electric, stepless, rails, water, air. `heavy`: trucks and buses, shifted with compressed air. */
export type Gearbox = 'manual' | 'automatic' | 'sequential' | 'heavy' | 'none';

const COMFORT = ['luxury', 'limousine', 'business', 'chauffeur'];
/** From this many gears on nobody shifts by hand any more. */
const TOO_MANY = 7;

/** Which gearbox a vehicle has, from its data alone. The first rule that fits wins. */
export function gearboxOf(def: Pick<VehicleDef, 'class' | 'tags' | 'sound' | 'physics'>): Gearbox {
  const { physics: p, tags = [] } = def, { engine } = def.sound;
  if ((p.type !== 'car' && p.type !== 'bike') || p.gears.length <= 1 || engine === 'electric' || engine === 'none') return 'none';
  if (def.class === 'race' || def.class === 'rally') return 'sequential';
  if (engine === 'truck' || engine === 'bus') return 'heavy';
  if (def.class === 'classic' || tags.includes('classic')) return 'manual';
  if (def.class === 'super' || p.gears.length >= TOO_MANY || tags.some((t) => COMFORT.includes(t))) return 'automatic';
  return 'manual';
}

/** dB that the engine gains at full throttle over an ordinary car. */
export const LOUDER: Partial<Record<VehicleClass, number>> = { race: 3, super: 2.5, rally: 2.5, sports: 2.5 };

/** Cars whose exhaust may crackle when the driver lifts the foot. */
export const isTuned = (def: Pick<VehicleDef, 'class' | 'tags'>): boolean =>
  ['sports', 'super', 'race', 'rally'].includes(def.class) || !!def.tags?.includes('tuned');

interface Style {
  id: SoundId;
  /** Seconds until the engine pulls again. */
  seconds: number;
  /** Share of the load that is left meanwhile. */
  left: number;
  /** How much it swings when the clutch bites. */
  lurch: number;
  /** Throttle between the gears on the way down. */
  blip: number;
}
const STYLES: Record<Exclude<Gearbox, 'none'>, Style> = {
  manual: { id: 'vehicle.gear', seconds: 0.26, left: 0.1, lurch: 0.22, blip: 0.4 },
  automatic: { id: 'vehicle.gear-soft', seconds: 0.14, left: 0.5, lurch: 0.06, blip: 0.18 },
  sequential: { id: 'vehicle.gear-race', seconds: 0.12, left: 0, lurch: 0.12, blip: 0.65 },
  heavy: { id: 'vehicle.gear-air', seconds: 0.35, left: 0.08, lurch: 0.15, blip: 0.25 },
};

/** Factors for the load and the revs of the engine voice, and load that is added. */
export interface Play { load: number; revs: number; blip: number }

/** Seconds between two sounds of the lever: through several gears in a row a driver moves it once. */
const HAND = 0.6;

/** Watches the gear of one vehicle. */
export class Shift {
  readonly #style: Style | null;
  #gear: number;
  #time = Infinity;
  #down = false;
  #quiet = 0;

  constructor(box: Gearbox, gear: number) {
    this.#style = box === 'none' ? null : STYLES[box];
    this.#gear = gear;
  }

  /** Fills `out`; returns the sound of a gear change that has just begun. */
  step(dt: number, gear: number, out: Play): SoundId | null {
    const s = this.#style, from = this.#gear;
    out.load = out.revs = 1;
    out.blip = 0;
    this.#gear = gear;
    if (!s) return null;
    this.#time += dt;
    this.#quiet -= dt;
    const changed = gear !== from && gear !== 0;
    if (changed) {
      // Into first or reverse at a standstill only the lever moves.
      this.#time = from > 0 && gear > 0 ? 0 : Infinity;
      this.#down = gear < from;
    }
    const t = this.#time;
    if (t < s.seconds) {
      out.load = s.left;
      if (this.#down) {
        const foot = Math.sin((Math.PI * t) / s.seconds);
        out.blip = s.blip * foot;
        out.revs = 1 + 0.1 * s.blip * foot;
      }
    } else if (t < s.seconds + 0.7) {
      const since = t - s.seconds, swing = s.lurch * Math.exp(-since / 0.14);
      out.load = 1 + swing * Math.cos(38 * since);
      out.revs = 1 + 0.1 * swing * Math.sin(38 * since);
    }
    if (!changed || this.#quiet > 0) return null;
    this.#quiet = HAND;
    return s.id;
  }
}

/** Seconds between two crackles, and how often a lift at high revs crackles at all. */
export const PAUSE = 9, CHANCE = 0.35;

/** The driver lifts the foot at high revs: unburnt fuel bangs in the hot exhaust, now and then. */
export class Lift {
  #wait = 3;
  /** Seconds since the pedal was last down. */
  #since = Infinity;

  /** `pedal` 0..1 of the driver (not the load: that also falls at every gear change), `revs` = share of the red line. */
  step(dt: number, pedal: number, revs: number, random: () => number): boolean {
    this.#wait -= dt;
    this.#since = pedal > 0.7 ? 0 : this.#since + dt;
    if (pedal > 0.15 || this.#since > 0.4) return false;
    this.#since = Infinity;
    if (revs < 0.7 || this.#wait > 0 || random() > CHANCE) return false;
    this.#wait = PAUSE;
    return true;
  }
}

/** Slow unevenness, -1..1, that never repeats: a steady engine must breathe, or it drones. */
export const wander = (time: number, seed: Vehicle['id']): number =>
  (Math.sin(time * 0.73 + seed) + Math.sin(time * 1.31 + seed * 2.1) + Math.sin(time * 2.27 + seed * 3.7)) / 3;
