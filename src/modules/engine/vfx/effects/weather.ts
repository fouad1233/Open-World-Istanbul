import { clamp, smoothstep } from '@core';
import type { Point3 } from '@contracts';

/** Ground on which pollen and dust hang in the air. */
export const PARKS: ReadonlySet<string> = new Set(['park', 'garden', 'forest', 'grove', 'grass', 'cemetery']);

/** 0..1: how well one sees warm exhaust. Winter in Istanbul, more at night, always over snow; nothing in summer. */
export function coldness(month: number, night: number, snow: number): number {
  const season = month === 12 || month <= 2 ? 0.8 : month === 3 || month === 11 ? 0.55 : month === 4 || month === 10 ? 0.2 : 0;
  return clamp(season * (1 + 0.4 * night) + snow, 0, 1);
}

/** 0..1: motes show only when one looks towards a low sun through dry air. `sun` is a unit vector, `forward` where the camera looks, `clear` metres of clear view: in fog the motes looked like snow. */
export function moteRate(sun: Readonly<Point3>, forward: Readonly<Point3>, rain: number, snow: number, clear = 40000): number {
  if (rain > 0.05 || snow > 0.05 || clear < 3000) return 0;
  const low = smoothstep(0.01, 0.08, sun.y) * (1 - smoothstep(0.25, 0.45, sun.y));
  const flat = Math.hypot(sun.x, sun.z) * Math.hypot(forward.x, forward.z);
  const facing = flat > 1e-4 ? (sun.x * forward.x + sun.z * forward.z) / flat : 0;
  return low * smoothstep(0.3, 0.8, facing);
}
