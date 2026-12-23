import type { Dish } from './dishes.ts';

/** Plain data: goes into the save as it is. */
export interface Hob {
  /** Dish id, null = nothing in it. */
  dish: string | null;
  on: boolean;
  /** Set temperature, °C. */
  set: number;
  /** Real temperature, °C. */
  temp: number;
  /** 1 = cooked through. */
  done: number;
  /** 1 = nicely browned, from 1.6 on it burns. */
  crust: number;
  /** Timer in seconds, 0 = off. */
  timer: number;
}

export type Stage = 'empty' | 'raw' | 'cooking' | 'ready' | 'over' | 'burnt';

const ROOM_TEMP = 21;
/** Below this nothing cooks. */
const COOKS_FROM = 80;
/** Seconds to come two thirds of the way to the set temperature. Real ovens need minutes; nobody would wait. */
const WARMS = 9, COOLS = 45, DOOR_OPEN = 14;
export const BURNT = 1.6;
/** Once cooked, everything goes slower: time to answer the bell. */
const GRACE = 0.45;

export const coldHob = (): Hob => ({ dish: null, on: false, set: 180, temp: ROOM_TEMP, done: 0, crust: 0, timer: 0 });

/** Speed of cooking relative to the ideal temperature of the dish. */
export function pace(temp: number, ideal: number): number {
  return temp <= COOKS_FROM ? 0 : ((temp - COOKS_FROM) / (ideal - COOKS_FROM)) ** 1.2;
}

/** Browning runs away with the temperature: 45° too hot is almost three times as fast. */
export function browning(temp: number, ideal: number): number {
  return temp <= COOKS_FROM ? 0 : Math.exp((temp - ideal) / 42);
}

/** Moves the clock of one oven or burner. Returns true when the timer rang during this time. */
export function heat(hob: Hob, dish: Dish | null, dt: number, doorOpen = false): boolean {
  let left = dt, rang = false;
  while (left > 0) {
    const step = Math.min(left, 0.5);
    left -= step;
    const goal = hob.on ? (doorOpen ? ROOM_TEMP + (hob.set - ROOM_TEMP) * 0.45 : hob.set) : ROOM_TEMP;
    const time = doorOpen ? DOOR_OPEN : goal > hob.temp ? WARMS : COOLS;
    hob.temp += (goal - hob.temp) * (1 - Math.exp(-step / time));
    if (dish) {
      const share = (step / dish.seconds) * (hob.done >= 1 ? GRACE : 1);
      hob.done = Math.min(3, hob.done + pace(hob.temp, dish.ideal) * share);
      hob.crust = Math.min(3, hob.crust + browning(hob.temp, dish.ideal) * share);
    }
    if (hob.timer > 0) {
      hob.timer = Math.max(0, hob.timer - step);
      if (hob.timer === 0) rang = true;
    }
  }
  return rang;
}

/** What happened while nobody was there. After ten minutes everything has burnt that could; the thermal fuse then cuts the power. */
export function heatWhileAway(hob: Hob, dish: Dish | null, seconds: number): void {
  heat(hob, dish, Math.min(600, Math.max(0, seconds)));
  if (seconds > 600) {
    hob.on = false;
    hob.temp = ROOM_TEMP;
  }
}

/** The worse of inside and outside decides: hot and fast gives a black crust over a raw middle. */
export function stage(hob: Hob): Stage {
  if (!hob.dish) return 'empty';
  const most = Math.max(hob.done, hob.crust);
  if (most >= BURNT) return 'burnt';
  if (hob.done < 0.12) return 'raw';
  if (hob.done < 0.9) return 'cooking';
  return most > 1.3 ? 'over' : 'ready';
}

/** 0 = ruined, 1 = as mother makes it. */
export function quality(hob: Hob): number {
  if (stage(hob) === 'burnt') return 0;
  const inside = hob.done < 1 ? hob.done ** 2 : 1 - Math.max(0, hob.done - 1.15) * 1.1;
  const outside = 1 - Math.min(0.5, Math.abs(hob.crust - Math.min(1, hob.done)) * 0.9);
  return Math.round(Math.min(1, Math.max(0, inside * Math.min(1, outside + 0.08))) * 100) / 100;
}

/** Seconds until it is ready at the present setting, counting the warm-up. */
export function secondsLeft(hob: Hob, dish: Dish): number {
  if (!hob.on || hob.done >= 1) return 0;
  const probe = { ...hob, timer: 0 };
  for (let t = 0; t < 900; t++) {
    if (probe.done >= 1) return t;
    heat(probe, dish, 1);
  }
  return 900;
}
