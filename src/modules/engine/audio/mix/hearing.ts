import { clamp } from '@core/math/scalar.ts';

/** What the listener gets from a source in a given place. Pure functions, no Web Audio. */

export interface Ear {
  x: number;
  y: number;
  z: number;
  /** Unit vector to the right of the view, on the ground plane. */
  rightX: number;
  rightZ: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface Heard {
  gain: number;
  /** -1 left .. 1 right */
  pan: number;
  /** Treble that is left, Hz. */
  cutoff: number;
  /** Doppler factor of the pitch. */
  rate: number;
  distance: number;
}

export const SPEED_OF_SOUND = 343;
/** Beyond this many half-volume distances a sound fades out completely. */
const REACH = 60;
const OPEN_TREBLE = 19000;

/** Half volume at `ref` metres, then 6 dB per doubling, zero at the end of its reach. */
export function distanceGain(distance: number, ref: number): number {
  const edge = clamp((1 - distance / (ref * REACH)) * 4, 0, 1);
  return (ref / (ref + distance)) * edge;
}

/** Air swallows treble: about 8 kHz are left at 150 m, 2 kHz at 1 km. */
export const airCutoff = (distance: number): number => Math.max(350, OPEN_TREBLE / (1 + (distance / 110) ** 1.05));

export function hear(ear: Ear, x: number, y: number, z: number, vx: number, vy: number, vz: number, ref: number, out: Heard): Heard {
  const dx = x - ear.x, dy = y - ear.y, dz = z - ear.z, d = Math.hypot(dx, dy, dz), inv = d > 1e-3 ? 1 / d : 0;
  out.distance = d;
  out.gain = distanceGain(d, ref);
  const side = (dx * ear.rightX + dz * ear.rightZ) * inv;
  // A source at arm's length surrounds the head, and no speaker pair should ever be completely silent on one side.
  out.pan = side * 0.85 * (d / (d + 1.5));
  // Forward on the ground plane is (rightZ, -rightX); sounds from behind lose some treble at the ear.
  const ahead = (dx * ear.rightZ - dz * ear.rightX) * inv;
  out.cutoff = airCutoff(d) * (ahead < 0 ? 1 + 0.4 * ahead : 1);
  const closing = -((vx - ear.vx) * dx + (vy - ear.vy) * dy + (vz - ear.vz) * dz) * inv;
  out.rate = clamp(SPEED_OF_SOUND / (SPEED_OF_SOUND - clamp(closing, -170, 170)), 0.6, 1.8);
  return out;
}

export interface Candidate {
  id: string;
  /** Loudness at the ear times importance. */
  score: number;
  sounding: boolean;
  /** Built from many nodes (engines, wheels). */
  heavy: boolean;
  loop: boolean;
  /** So many of the same kind at once are enough: ten diesels are no more than three. */
  most: number;
}

/**
 * Voices at the same time, how many of them may be engines and wheels, and how many may be loops. The rest is kept free for single sounds:
 * without it every shot throws an engine out, which comes back a moment later. Everybody else is silent and costs nothing.
 */
export interface Limits { voices: number; heavy: number; loops: number }
export const COMPUTER: Limits = { voices: 28, heavy: 10, loops: 21 };
export const PHONE: Limits = { voices: 14, heavy: 5, loops: 9 };
/** Below this score nobody would notice the sound: about -62 dB. */
export const INAUDIBLE = 0.0008;

const strength = (c: Candidate): number => c.score * (c.sounding ? 1.4 : 1);
const byStrength = (a: Candidate, b: Candidate): number => strength(b) - strength(a);
const same = new Map<string, number>();

/**
 * Chooses the voices that may sound. A sounding voice keeps its place until a rival is clearly louder,
 * so two equal sounds do not take turns. Fills and returns `out`.
 */
export function electVoices<T extends Candidate>(all: Iterable<T>, out: T[], limits: Limits = COMPUTER): T[] {
  out.length = 0;
  for (const c of all) if (c.score > INAUDIBLE * (c.sounding ? 0.6 : 1)) out.push(c);
  out.sort(byStrength);
  same.clear();
  let n = 0, heavy = 0, loops = 0;
  for (const c of out) {
    if (n === limits.voices) break;
    const k = same.get(c.id) ?? 0;
    if (k >= c.most || (c.heavy && heavy >= limits.heavy) || (c.loop && loops >= limits.loops)) continue;
    same.set(c.id, k + 1);
    if (c.heavy) heavy++;
    if (c.loop) loops++;
    out[n++] = c;
  }
  out.length = n;
  return out;
}
