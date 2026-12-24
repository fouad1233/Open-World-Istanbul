/** How many people a place has at a certain hour. Pure numbers, tuned on what Istanbul looks like. */

/** One square of 64 m. */
export interface PlaceInfo {
  pave: number; plaza: number; green: number; edge: number;
  /** Metres of pavement at the waterside. */
  water: number;
  road: number;
  shops: number;
  /** 0 = back lane, 1 = main street, 2 = pedestrian street. */
  rank: number;
  /** Factor of the district. */
  district: number;
}

export interface Moment { hour: number; weekday: number; rain: number; snow: number; month: number }

/** Every two hours from midnight. */
type Curve = readonly number[];
const HOME: Curve = [0.05, 0.02, 0.03, 0.25, 0.85, 0.6, 0.65, 0.6, 0.75, 1, 0.55, 0.2];
const SHOPS: Curve = [0.1, 0.03, 0.03, 0.12, 0.5, 0.75, 0.95, 0.95, 1, 1.1, 0.75, 0.3];
/** Pedestrian streets with bars and cinemas do not sleep. */
const PROMENADE: Curve = [0.55, 0.22, 0.06, 0.08, 0.28, 0.55, 0.8, 0.9, 1.05, 1.25, 1.15, 0.9];
/** Famous squares: visitors by day, meetings and strolls in the evening. */
const SQUARES: Curve = [0.35, 0.12, 0.05, 0.12, 0.45, 0.75, 0.95, 1, 1.05, 1.05, 0.85, 0.65];
const SHORE: Curve = [0.2, 0.06, 0.08, 0.28, 0.4, 0.5, 0.6, 0.75, 1, 1.3, 1.1, 0.55];

export function at(curve: Curve, hour: number): number {
  const h = (((hour % 24) + 24) % 24) / 2, i = Math.floor(h), t = h - i;
  return curve[i % 12]! * (1 - t) + curve[(i + 1) % 12]! * t;
}

const weekend = (m: Moment): boolean => m.weekday === 0 || m.weekday === 6;

/** Rain empties the squares, less the shopping streets; snow brings some out to play. */
function weather(m: Moment, sheltered: number): number {
  return (1 - m.rain * (0.72 - 0.35 * sheltered)) * (1 - 0.3 * m.snow) * (m.month <= 2 || m.month === 12 ? 0.85 : 1);
}

/** People in this square, before the budget of the machine. */
export function peopleIn(p: PlaceInfo, m: Moment): number {
  const walk = p.pave + p.plaza + p.edge * 0.7, free = weekend(m), sunday = m.weekday === 0;
  if (walk < 12) return Math.min(2, p.green * 0.0006 * at(SHORE, m.hour) * p.district);
  const home = walk * 0.0011 * at(HOME, m.hour) * (free ? 0.8 : 1);
  const shops = walk * 0.0016 * Math.min(14, p.shops) ** 0.85 * at(SHOPS, m.hour) * (sunday ? 0.75 : m.weekday === 6 ? 1.25 : 1);
  const street = walk * [0, 0.0022, 0.034][p.rank]! * at(p.rank === 2 ? PROMENADE : SHOPS, m.hour) * (free ? 1.3 : 1);
  // Taksim, Eminönü, Sultanahmet: the open space itself is the goal. An ordinary square of a quiet district adds nothing.
  const square = p.plaza * Math.min(1, p.plaza / 1200) * 0.013 * Math.max(0, p.district - 0.9) * at(SQUARES, m.hour) * (free ? 1.2 : 1);
  const shore = Math.min(1, p.water / 60) * walk * 0.012 * at(SHORE, m.hour) * (sunday ? 1.7 : free ? 1.4 : 1);
  const green = p.green * 0.0012 * at(SHORE, m.hour) * (free ? 1.8 : 0.8) * Math.min(1, (p.pave + p.plaza) / 200);
  return (home + shops + street) * weather(m, Math.min(1, p.shops / 8)) * p.district + (shore + green) * weather(m, 0) * Math.sqrt(p.district) + square * weather(m, 0.3);
}

/** How much of the crowd is left at a distance. Falls slowly at first: what stands around the player counts most. */
export const share = (distance: number, k: number): number => Math.exp(-((distance / k) ** 1.5));

/**
 * Shares a limited number of people out over squares at these distances: near ones stay full, far ones thin out.
 * Returns the metres after which the crowd is down to a third; Infinity when everybody fits.
 */
export function thinning(wish: ArrayLike<number>, distance: ArrayLike<number>, limit: number): number {
  const total = (k: number): number => {
    let sum = 0;
    for (let i = 0; i < wish.length; i++) sum += wish[i]! * share(distance[i]!, k);
    return sum;
  };
  if (total(1e9) <= limit) return Infinity;
  let low = 4, high = 4000;
  for (let i = 0; i < 24; i++) {
    const mid = Math.sqrt(low * high);
    if (total(mid) > limit) high = mid;
    else low = mid;
  }
  return low;
}

/** Whether a football evening is on: about twice a week in the season, the same for everybody who asks. */
export const isMatchDay = (day: number, weekday: number, month: number): boolean => month !== 6 && month !== 7 && (weekday === 6 || weekday === 0 || weekday === 3) && (day * 7 + 3) % 5 < 3;
