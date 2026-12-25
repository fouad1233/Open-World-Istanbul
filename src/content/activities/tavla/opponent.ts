import type { Rng } from '@contracts';
import { allPlays, count, diceOf, pips, type Play, type Side, type Table } from './rules.ts';

/** Çırak plays what comes to mind, kalfa knows the rules of thumb, usta also thinks about your next throw. */
export type Level = 0 | 1 | 2;

/** Chance of 36 to be hit by a piece `d` points away. */
const SHOT = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3];

/** Higher is better for the side. */
export function judge(t: Table, side: Side): number {
  const other = -side as Side;
  let value = (pips(t, other) - pips(t, side)) * 1.0 + t.off[side] * 6 - t.off[other] * 6 + t.bar[other] * 14 - t.bar[side] * 16;
  let last = -1;
  // Does anybody still have to pass anybody?
  for (let i = 0; i < 24; i++) if (count(t, side, i) < 0) last = Math.max(last, i);
  let contact = t.bar[other] > 0 || t.bar[side] > 0;
  for (let i = 23; i >= 0 && !contact; i--) if (count(t, side, i) > 0) contact = [...Array(i).keys()].some((k) => count(t, side, k) < 0);
  if (!contact) return value;
  let wall = 0;
  for (let i = 0; i < 24; i++) {
    const n = count(t, side, i);
    if (n >= 2) {
      value += i < 6 ? 7 - Math.abs(i - 4) : i < 9 ? 4 : i >= 18 ? 4 : 1.5;
      wall++;
      if (wall > 2) value += wall * 1.6;
      if (n > 3) value -= (n - 3) * 1.8;
    } else {
      wall = 0;
      if (n !== 1) continue;
      let shots = 0;
      for (let d = 1; d <= 12 && i - d >= 0; d++) if (count(t, side, i - d) < 0) shots += SHOT[d]!;
      if (t.bar[other]) shots += SHOT[Math.min(12, i + 1)]!;
      value -= (Math.min(30, shots) / 36) * (8 + (24 - i) * 1.0);
    }
  }
  return value;
}

/** Mean of the best answers of the other side over all 21 throws. */
function afterReply(t: Table, side: Side): number {
  const other = -side as Side;
  let sum = 0;
  for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) {
    let worst = Infinity;
    for (const reply of allPlays(t, other, diceOf(a, b))) worst = Math.min(worst, judge(reply.table, side));
    sum += worst * (a === b ? 1 : 2);
  }
  return sum / 36;
}

/** Yields between the expensive parts, so the game can draw a frame there; returns the chosen play. */
export function* think(t: Table, side: Side, dice: readonly number[], level: Level, rng: Rng): Generator<void, Play> {
  const plays = allPlays(t, side, dice);
  const ranked = plays.map((play) => ({ play, value: judge(play.table, side) + (level === 0 ? rng.range(-22, 22) : level === 1 ? rng.range(-3, 3) : 0) })).sort((a, b) => b.value - a.value);
  // With four equal dice there are too many answers to look at in time.
  if (level < 2 || ranked.length < 2) return ranked[0]!.play;
  let best = ranked[0]!, value = -Infinity;
  for (const r of ranked.slice(0, 4)) {
    yield;
    const v = afterReply(r.play.table, side);
    if (v > value) [best, value] = [r, v];
  }
  return best.play;
}
