import type { Rng } from '@contracts';

export const TICKET = 100, CARD = 50;

export interface Ticket { number: number; day: number }

/** What a five-figure ticket wins: more of the last figures right, more money. */
export function prizeOf(ticket: number, drawn: number): number {
  let same = 0;
  for (let k = 10; k <= 100000 && ticket % k === drawn % k; k *= 10) same++;
  return [0, 100, 1500, 15000, 100000, 1000000][same]!;
}

export const PRIZES = [25, 50, 100, 250, 1000, 5000, 50000];
const WEIGHTS = [16, 9, 5, 1.6, 0.3, 0.03, 0.002];

/** Nine fields; three equal ones win. `win` is decided first, the picture follows. */
export function scratchCard(rng: Rng): { cells: number[]; win: number } {
  let left = rng.next() * 100, win = 0;
  for (const [i, w] of WEIGHTS.entries()) if ((left -= w) < 0) {
    win = PRIZES[i]!;
    break;
  }
  const cells: number[] = win ? [win, win, win] : [];
  // Never three of another kind, but often two: that is what keeps people scratching.
  while (cells.length < 9) {
    const p = rng.pick(PRIZES), limit = p === win ? 3 : 2;
    if (cells.filter((c) => c === p).length < limit) cells.push(p);
  }
  for (let i = 8; i > 0; i--) {
    const k = rng.int(0, i);
    [cells[i], cells[k]] = [cells[k]!, cells[i]!];
  }
  return { cells, win };
}
