import type { CarLight, WalkLight } from '@contracts/ext/roads.ts';
import { hash2 } from '@core/math/index.ts';
import type { Approach } from './approaches.ts';

export const YELLOW = 3, ALL_RED = 2;
/** Walking pace on a crossing. */
const PACE = 1.3;

/** Roads that have green together. An empty phase belongs to people on foot. */
export interface Phase { approaches: Approach[]; start: number; green: number }
export interface Plan { phases: Phase[]; cycle: number; offset: number }

/** Parallel or facing each other: they never cross. Facing traffic that turns left waits for a gap. */
export function agree(a: Approach, b: Approach): boolean {
  const dot = a.dx * b.dx + a.dz * b.dz;
  // 22 degrees side by side, 40 degrees head on.
  return dot > 0.927 || dot < -0.766;
}

/** Splits the approaches of one junction into phases, the weightiest road first. */
export function makePlan(approaches: readonly Approach[], x: number, z: number): Plan {
  const phases: Phase[] = [];
  for (const a of approaches) {
    const with_ = phases.find((p) => p.approaches.every((b) => agree(a, b)));
    if (with_) with_.approaches.push(a);
    else phases.push({ approaches: [a], start: 0, green: 0 });
  }
  const alone = phases.length === 1, many = phases.length > 2, top = phases[0]?.approaches[0]?.weight ?? 0;
  let at = 0;
  for (const p of phases) {
    const share = top ? p.approaches[0].weight / top : 1, spread = hash2(Math.round(x), Math.round(z), 71) * 3;
    p.start = at;
    p.green = Math.round(alone ? 32 + spread : many ? 20 + 5 * share : 20 + 12 * share + spread);
    at += p.green + YELLOW + ALL_RED;
  }
  // A light in the middle of a street is there for people who cross: they need a phase of their own.
  if (alone) at = (phases.push({ approaches: [], start: at, green: 14 }), at + 14 + ALL_RED);
  return { phases, cycle: at, offset: Math.round(hash2(Math.round(x), Math.round(z), 72) * at) };
}

/** Seconds since the start of the green of a phase, 0 to `cycle`. */
const since = (p: Plan, phase: Phase, time: number): number => {
  const t = (time + p.offset - phase.start) % p.cycle;
  return t < 0 ? t + p.cycle : t;
};

export function carLight(p: Plan, phase: Phase, time: number): CarLight {
  const t = since(p, phase, time);
  return t < phase.green ? 'green' : t < phase.green + YELLOW ? 'yellow' : 'red';
}

/** Seconds until the colour changes. */
export function untilChange(p: Plan, phase: Phase, time: number): number {
  const t = since(p, phase, time);
  return (t < phase.green ? phase.green : t < phase.green + YELLOW ? phase.green + YELLOW : p.cycle) - t;
}

/** For people who cross the roads of `phase`, `width` metres wide: they walk while those stand. */
export function walkLight(p: Plan, phase: Phase, time: number, width: number): WalkLight {
  const t = since(p, phase, time), left = p.cycle - t;
  if (t < phase.green + YELLOW + ALL_RED || left < 1.5) return 'wait';
  return left > 1.5 + width / PACE ? 'walk' : 'blink';
}
