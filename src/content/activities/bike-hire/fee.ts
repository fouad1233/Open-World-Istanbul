export const DEPOSIT = 400, OPEN = 15;

/** Lira for a ride: opening fee and every begun minute; never more than the deposit. */
export function fee(seconds: number, minute: number): number {
  return Math.min(DEPOSIT, OPEN + Math.ceil(Math.max(0, seconds) / 60) * minute);
}
