import type { Vehicle } from '@contracts';
import { clamp } from '@core/math/scalar.ts';
import { ENGINES, type CombustionId } from '../live/engine-specs.ts';

/** Idle and top speed of the machines that are not piston engines, in the unit their voice expects. */
const OTHERS: Record<string, readonly [idle: number, top: number]> = { electric: [0, 14000], jet: [2200, 10000], rotor: [300, 390], tram: [0, 0], train: [0, 0] };
/** A gear change drops the revs by about this ratio when nothing better is known. */
const GEARS = 5;

export interface Drive { rpm: number; load: number }

/**
 * Crank speed and load of a vehicle. Physics gives the true numbers for vehicles it simulates; traffic that is moved on
 * rails has none, so they are worked out from its speed as if an average driver changed gears.
 */
export function drive(v: Pick<Vehicle, 'def' | 'rpm' | 'speed' | 'controls' | 'load'>, acceleration: number, out: Drive): Drive {
  const engine = v.def.sound.engine, spec = ENGINES[engine as CombustionId] as { idle: number; redline: number } | undefined;
  const [idle, top] = spec ? [spec.idle, spec.redline] : (OTHERS[engine] ?? [0, 0]);
  const c = v.controls, pedal = Math.max(Math.abs(c.throttle), c.boost, 0), speed = Math.abs(v.speed);
  const effort = clamp(0.12 + acceleration / 3.5 + (speed > 1 ? 0.12 : 0), 0, 1);
  const limit = v.def.physics.topSpeedKmh / 3.6, share = clamp(speed / Math.max(limit, 1), 0, 1);
  out.load = v.load ?? (pedal > 0.02 ? pedal : speed > 0.5 ? effort : 0);
  if (engine === 'rotor') {
    out.rpm = top;
    out.load = clamp(0.35 + 0.65 * Math.max(c.collective, 0) + 0.2 * share, 0, 1);
  } else if (engine === 'jet') out.rpm = idle + (top - idle) * clamp(Math.max(pedal, share * 0.75), 0, 1);
  else if (v.def.physics.type === 'car' || v.def.physics.type === 'bike' || v.def.physics.type === 'tracked') {
    const real = v.def.physics.redlineRpm;
    // The catalogue may give a car another redline than the sound was made for: compare shares, not numbers.
    if (v.rpm > 0) out.rpm = engine === 'electric' ? v.rpm : idle + (top - idle) * clamp((v.rpm - idle * 0.9) / Math.max(real - idle, 1), 0, 1.05);
    else out.rpm = engine === 'electric' ? top * share : idle + (top - idle) * geared(share, v.def.physics.gears.length || GEARS);
  } else if (v.rpm > idle * 0.5 && v.rpm < top * 1.2) out.rpm = v.rpm;
  else out.rpm = idle + (top - idle) * clamp(0.85 * Math.max(pedal * 0.9, share), 0, 1);
  return out;
}

/** Share of the rev range for a share of the top speed: climbs, drops at every change, never near the limit. */
export function geared(share: number, gears: number): number {
  if (share < 0.004) return 0;
  // Gears are shorter at the bottom: gear g ends at (g / gears) ^ 1.6 of the top speed.
  const g = Math.min(gears, Math.floor((share ** (1 / 1.6)) * gears) + 1), end = (g / gears) ** 1.6;
  return clamp(0.52 * (share / end), g === 1 ? 0.04 : 0.1, 0.6);
}
