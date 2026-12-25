/**
 * Backgammon as it is played in Turkey. Points 0..23; side 1 walks from 23 down to 0, side -1 from 0 up to 23.
 * A positive number on a point = pieces of side 1. Pure data, no picture.
 */
export type Side = 1 | -1;

export interface Table {
  points: Int8Array;
  bar: { 1: number; [-1]: number };
  off: { 1: number; [-1]: number };
}

export const BAR = 24, OFF = -1;

/** Seen by the side that moves: 23 = farthest, 0 = last point, `BAR` and `OFF` at the ends. */
export interface Step { from: number; to: number; die: number }

const own = (side: Side, i: number): number => (side === 1 ? i : 23 - i);

export function newTable(): Table {
  const points = new Int8Array(24);
  for (const [i, n] of [[23, 2], [12, 5], [7, 3], [5, 5]] as const) {
    points[i] = n;
    points[23 - i] = -n;
  }
  return { points, bar: { 1: 0, [-1]: 0 }, off: { 1: 0, [-1]: 0 } };
}

export function copy(t: Table): Table {
  return { points: t.points.slice(), bar: { ...t.bar }, off: { ...t.off } };
}

/** Pieces of the side on its own point `i`; negative = the other side stands there. */
export function count(t: Table, side: Side, i: number): number {
  return t.points[own(side, i)]! * side;
}

/** Point of the picture (0..23 of side 1) for a point of a side. */
export function toPicture(side: Side, i: number): number {
  return own(side, i);
}

export function allHome(t: Table, side: Side): boolean {
  if (t.bar[side]) return false;
  for (let i = 6; i < 24; i++) if (count(t, side, i) > 0) return false;
  return true;
}

function stepWith(t: Table, side: Side, from: number, die: number, home: boolean): Step | null {
  const to = from - die;
  if (to >= 0) return count(t, side, to) < -1 ? null : { from, to, die };
  if (!home) return null;
  // Too high a die may only take a piece from the highest occupied point.
  if (to < -1) for (let i = from + 1; i < 6; i++) if (count(t, side, i) > 0) return null;
  return { from, to: OFF, die };
}

/** Everything one die can do. */
export function stepsFor(t: Table, side: Side, die: number): Step[] {
  if (t.bar[side]) {
    const step = stepWith(t, side, BAR, die, false);
    return step ? [step] : [];
  }
  const home = allHome(t, side), out: Step[] = [];
  for (let i = 23; i >= 0; i--) {
    if (count(t, side, i) <= 0) continue;
    const step = stepWith(t, side, i, die, home);
    if (step) out.push(step);
  }
  return out;
}

/** Plays a step; true = a piece was hit. */
export function play(t: Table, side: Side, { from, to }: Step): boolean {
  if (from === BAR) t.bar[side]--;
  else t.points[own(side, from)]! -= side;
  if (to === OFF) {
    t.off[side]++;
    return false;
  }
  const at = own(side, to), hit = t.points[at] === -side;
  if (hit) {
    t.points[at] = 0;
    t.bar[-side as Side]++;
  }
  t.points[at]! += side;
  return hit;
}

export function diceOf(a: number, b: number): number[] {
  return a === b ? [a, a, a, a] : [a, b];
}

/** How many of the dice can be played at best. */
function depth(t: Table, side: Side, dice: readonly number[]): number {
  let best = 0;
  for (const [i, die] of dice.entries()) {
    if (dice.indexOf(die) !== i) continue;
    const rest = dice.filter((_, k) => k !== i);
    for (const step of stepsFor(t, side, die)) {
      if (!rest.length) return 1;
      const next = copy(t);
      play(next, side, step);
      best = Math.max(best, 1 + depth(next, side, rest));
      if (best === dice.length) return best;
    }
  }
  return best;
}

/** Steps that may be made now: both dice must be used if that is possible, otherwise the higher one if it can be. */
export function legalSteps(t: Table, side: Side, dice: readonly number[]): Step[] {
  const most = depth(t, side, dice);
  if (!most) return [];
  const out: Step[] = [];
  for (const [i, die] of dice.entries()) {
    if (dice.indexOf(die) !== i) continue;
    const rest = dice.filter((_, k) => k !== i);
    for (const step of stepsFor(t, side, die)) {
      const next = copy(t);
      play(next, side, step);
      if (1 + (rest.length && most > 1 ? depth(next, side, rest) : 0) === most) out.push(step);
    }
  }
  if (most === 1 && dice.length === 2) {
    const high = Math.max(...dice), highest = out.filter((s) => s.die === high);
    if (highest.length) return highest;
  }
  return out;
}

export interface Play { steps: Step[]; table: Table }

/** All different positions one throw can lead to. */
export function allPlays(t: Table, side: Side, dice: readonly number[]): Play[] {
  const seen = new Map<string, Play>();
  const walk = (at: Table, left: readonly number[], steps: Step[]): void => {
    const next = left.length ? legalSteps(at, side, left) : [];
    if (!next.length) {
      const key = `${at.points.join()} ${at.bar[1]} ${at.bar[-1]}`;
      if (!seen.has(key)) seen.set(key, { steps, table: at });
      return;
    }
    for (const step of next) {
      const table = copy(at), i = left.indexOf(step.die);
      play(table, side, step);
      walk(table, left.filter((_, k) => k !== i), [...steps, step]);
    }
  };
  walk(t, dice, []);
  return [...seen.values()];
}

export function pips(t: Table, side: Side): number {
  let n = t.bar[side] * 25;
  for (let i = 0; i < 24; i++) n += Math.max(0, count(t, side, i)) * (i + 1);
  return n;
}

/** 0 = nobody yet; 2 = the loser has not taken off a single piece (mars). */
export function points(t: Table, side: Side): 0 | 1 | 2 {
  if (t.off[side] < 15) return 0;
  return t.off[-side as Side] === 0 ? 2 : 1;
}
