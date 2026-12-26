import { clamp } from '@core/math/scalar.ts';

/** Which two loops sound at a crank speed: `index` and `index + 1`; `mix` 0 = only the first, 1 = only the second. */
export interface Blend { index: number; mix: number }

/** `speeds` rise. Around the middle between two loops they melt into each other, elsewhere one is enough. */
export function blend(speeds: readonly number[], rpm: number, out: Blend): Blend {
  let i = 0;
  while (i < speeds.length - 2 && rpm > speeds[i + 1]!) i++;
  out.index = i;
  if (speeds.length < 2) out.mix = 0;
  else {
    const x = Math.log(Math.max(rpm, 1) / speeds[i]!) / Math.log(speeds[i + 1]! / speeds[i]!);
    const t = clamp((x - 0.2) / 0.6, 0, 1);
    out.mix = t * t * (3 - 2 * t);
  }
  return out;
}

/** Slower than this a recording turns into mud: below, the pitch stays where it is. */
export const SLOWEST = 0.6;
export const rateOf = (rpm: number, recorded: number): number => Math.max(SLOWEST, rpm / recorded);
