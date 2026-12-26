import { fromDb } from '../dsp/level.ts';
import { Rig, type LiveFactory } from './rig.ts';

interface HornSpec {
  /** Notes and their start in seconds. */
  notes: ReadonlyArray<readonly [hz: number, at: number]>;
  /** Peaks of the trumpet: `[Hz, Q, dB]`. */
  bell: ReadonlyArray<readonly [number, number, number]>;
  /** Highest partials once the air is up. */
  bright: number;
  attack: number;
  release: number;
  /** Pitch at the start, relative: air horns begin flat. */
  sag: number;
  breath: number;
  /** Volume of one horn in dB. */
  level: number;
}

const HORNS: Record<string, HornSpec> = {
  truck: { notes: [[185, 0], [233, 0.015], [311, 0.02]], bell: [[620, 1, 6], [1400, 1.2, 4]], bright: 2600, attack: 0.05, release: 0.1, sag: 0.95, breath: 0.04, level: -14 },
  bus: { notes: [[294, 0], [370, 0]], bell: [[850, 1, 6], [1900, 1.2, 3]], bright: 2800, attack: 0.03, release: 0.06, sag: 0.97, breath: 0.01, level: -15 },
  boat: { notes: [[262, 0], [330, 0]], bell: [[720, 1.2, 7], [1700, 1.5, 7]], bright: 3600, attack: 0.03, release: 0.09, sag: 0.96, breath: 0.03, level: -5 },
  // The Bosphorus ferry: a deep note, then the second one joins.
  ferry: { notes: [[98, 0], [147, 0.32]], bell: [[290, 1, 6], [690, 1.3, 7]], bright: 1900, attack: 0.22, release: 0.55, sag: 0.93, breath: 0.12, level: -1 },
  tram: { notes: [[330, 0], [392, 0]], bell: [[1000, 1.4, 7], [2300, 1.6, 6]], bright: 4000, attack: 0.02, release: 0.08, sag: 0.98, breath: 0.01, level: -5 },
  train: { notes: [[277, 0], [330, 0.02], [415, 0.03]], bell: [[830, 1, 7], [1900, 1.4, 7]], bright: 4200, attack: 0.09, release: 0.3, sag: 0.94, breath: 0.07, level: -3.5 },
};

/** A real horn (a small British car), blown for as long as the button is held. The scooter's is smaller, so it sounds higher. */
const RECORDED: Record<string, { rate: number; level: number; bright: number }> = {
  car: { rate: 1, level: -13.2, bright: 2400 },
  scooter: { rate: 1.19, level: -15.2, bright: 2800 },
};
const recorded = (id: string): LiveFactory => (ctx, output) => {
  const h = RECORDED[id]!, rig = new Rig(ctx, output), level = rig.gain(0, rig.filter('lowpass', h.bright, 0.5));
  rig.take('horn.car', 0, h.rate, level, () => rig.glide(level.gain, fromDb(h.level), 0.012));
  return rig.voice(undefined, 0.05);
};

export function horn(id: string): LiveFactory {
  if (id in RECORDED) return recorded(id);
  const h = HORNS[id]!;
  return (ctx, output) => {
    const rig = new Rig(ctx, output), t = ctx.currentTime, low = rig.filter('lowpass', h.bright, 0.7);
    let bell: AudioNode = low;
    for (const [hz, q, db] of h.bell) bell = rig.filter('peaking', hz, q, bell, db);
    low.frequency.setValueAtTime(h.bright * 0.25, t);
    low.frequency.setTargetAtTime(h.bright, t, h.attack);
    for (const [hz, at] of h.notes) {
      const level = rig.gain(0, bell);
      level.gain.setTargetAtTime((0.22 * fromDb(h.level)) / Math.sqrt(h.notes.length), t + at, h.attack / 2);
      // Two reeds a hair apart keep the tone alive.
      for (const detune of [1, 1.0022]) rig.bend(rig.osc('sawtooth', hz * detune, level), hz * detune * h.sag, hz * detune, h.attack + at * 0.4);
    }
    if (h.breath) {
      const air = rig.gain(0, rig.filter('bandpass', 1500, 0.5));
      rig.noise('white', air);
      air.gain.setTargetAtTime(h.breath, t, h.attack / 3);
      air.gain.setTargetAtTime(h.breath * 0.5, t + h.attack * 1.5, h.attack);
    }
    return rig.voice(undefined, h.release);
  };
}

export const HORN_IDS = [...Object.keys(HORNS), ...Object.keys(RECORDED)];
