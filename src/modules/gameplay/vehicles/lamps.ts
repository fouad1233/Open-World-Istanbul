/** Which lamps shine, and how strongly. Pure: state in, numbers out. */
import type { Vehicle } from '@contracts';

/** Same order as `LAMP_KINDS`: head, tail, left, right, reverse, siren-a, siren-b. */
export const HEAD = 0, TAIL = 1, LEFT = 2, RIGHT = 3, REVERSE = 4, SIREN_A = 5, SIREN_B = 6;
export const LAMP_COUNT = 7;

/** Blinks per second. */
const BLINK = 1.45;

type LampSource = Pick<Vehicle, 'lights' | 'gear' | 'engineOn' | 'siren' | 'braking' | 'indicators' | 'alarm'>;

/** Three quick flashes on one side, then on the other. */
const flash = (t: number): number => (t < 0.5 && (t * 6) % 1 < 0.55 ? 1 : 0);

/** Writes 0..1.5 per lamp kind. `time` in seconds, `offset` 0..1 keeps cars from blinking in step. */
export function shine(v: LampSource, time: number, offset: number, power: number, out: Float32Array): void {
  const on = v.lights !== 'off', blink = v.indicators && v.indicators !== 'off' ? ((time * BLINK + offset) % 1 < 0.52 ? 1 : 0) : 0;
  const alarm = v.alarm && (time * 2.2) % 1 < 0.5 ? 1 : 0;
  // By day a running car shows its strips.
  out[HEAD] = v.lights === 'high' ? 1.5 : on ? 1 : alarm ? 0.8 : v.engineOn ? 0.16 : 0;
  out[TAIL] = v.braking && v.engineOn ? 1.25 : on ? 0.36 : 0;
  out[LEFT] = Math.max(alarm, v.indicators === 'left' || v.indicators === 'hazard' ? blink : 0);
  out[RIGHT] = Math.max(alarm, v.indicators === 'right' || v.indicators === 'hazard' ? blink : 0);
  out[REVERSE] = v.engineOn && v.gear < 0 ? 0.8 : 0;
  const s = (time * 1.9 + offset) % 1;
  out[SIREN_A] = v.siren ? flash(s) : 0;
  out[SIREN_B] = v.siren ? flash((s + 0.5) % 1) : 0;
  if (power < 1) for (let i = 0; i < LAMP_COUNT; i++) out[i]! *= power;
}
