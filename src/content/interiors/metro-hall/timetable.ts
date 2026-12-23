import type { TransitStop } from '@contracts/ext/transit.ts';

/** Seconds: a train comes, opens, closes, leaves, and the platform waits for the next one. */
const COME = 6, OPEN = 1.2, STAY = 15, LEAVE = 6, EMPTY = 14;
export const CYCLE = COME + OPEN + STAY + OPEN + LEAVE + EMPTY;
/** Metres from the resting place to a place where nobody sees the train. */
export const AWAY = 17;

export interface TrainState {
  /** Metres from the resting place, along the direction of travel. */
  x: number;
  /** 0 closed, 1 open. */
  doors: number;
  visible: boolean;
}

/** Brakes evenly on the way in and gathers speed evenly on the way out. */
export function trainAt(seconds: number, out: TrainState = { x: 0, doors: 0, visible: false }): TrainState {
  let t = ((seconds % CYCLE) + CYCLE) % CYCLE;
  out.doors = 0;
  out.visible = true;
  if (t < COME) {
    out.x = -AWAY * (1 - t / COME) ** 2;
    return out;
  }
  out.x = 0;
  if ((t -= COME) < OPEN) out.doors = t / OPEN;
  else if ((t -= OPEN) < STAY) out.doors = 1;
  else if ((t -= STAY) < OPEN) out.doors = 1 - t / OPEN;
  else if ((t -= OPEN) < LEAVE) out.x = AWAY * (t / LEAVE) ** 2;
  else out.visible = false;
  return out;
}

const RAILS: ReadonlySet<string> = new Set(['metro', 'rail', 'funicular', 'tram']);

/** Up to `count` stations to ride to: metros first, every name once, not the one we stand in, spread from near to far. */
export function destinations(stops: readonly TransitStop[], x: number, z: number, count: number): TransitStop[] {
  const seen = new Set<string>(), far = (s: TransitStop): number => Math.hypot(s.position[0] - x, s.position[2] - z);
  const metro = stops.filter((s) => s.kind === 'metro'), list = (metro.length ? metro : stops.filter((s) => RAILS.has(s.kind)))
    .map((s) => ({ s, d: far(s) })).filter((e) => e.d > 400).sort((a, b) => a.d - b.d).filter(({ s }) => !seen.has(s.name.tr) && seen.add(s.name.tr));
  if (list.length <= count) return list.map((e) => e.s);
  // Near ones are asked for most: the steps grow.
  return Array.from({ length: count }, (_, i) => list[Math.max(i, Math.round((i / (count - 1)) ** 1.8 * (list.length - 1)))]!.s);
}
