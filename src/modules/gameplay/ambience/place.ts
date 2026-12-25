/** What the ears know about the spot they are at. Filled by `sense.ts`, read by `rules.ts`; no game code here. */
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export interface Place {
  hour: number;
  /** Game day; day % 7 = weekday, 0 is Monday. */
  day: number;
  season: Season;
  /** 0..1 */
  rain: number;
  snow: number;
  /** m/s */
  wind: number;
  fog: boolean;
  indoors: boolean;
  /** Metres of the ears above the ground. */
  height: number;
  /** Height of the ground above the sea. */
  altitude: number;
  /** 0..1 each: what surrounds the listener. */
  traffic: number;
  people: number;
  shops: number;
  cafes: number;
  market: number;
  green: number;
  water: number;
  /** A quiet residential street. */
  back: number;
  construction: number;
  /** Metres; Infinity = none. */
  tram: number;
  church: number;
  mosque: number;
  stadium: number;
}

export const emptyPlace = (): Place => ({
  hour: 12, day: 0, season: 'summer', rain: 0, snow: 0, wind: 3, fog: false, indoors: false, height: 1.7, altitude: 10,
  traffic: 0, people: 0, shops: 0, cafes: 0, market: 0, green: 0, water: 0, back: 0, construction: 0,
  tram: Infinity, church: Infinity, mosque: Infinity, stadium: Infinity,
});

/** The game starts in summer; thirty game days make a season, and lying snow is winter whatever the calendar says. */
export function seasonOf(day: number, snow: number): Season {
  if (snow > 0.05) return 'winter';
  return (['summer', 'autumn', 'winter', 'spring'] as const)[Math.floor(day / 30) % 4]!;
}

/** Piecewise linear over the hours of a day: `[[hour, value], ...]`, ascending, wraps at midnight. */
export function daily(curve: ReadonlyArray<readonly [number, number]>, hour: number): number {
  const n = curve.length;
  for (let i = 0; i < n; i++) {
    const [h1, v1] = curve[i]!, [h0, v0] = curve[(i + n - 1) % n]!;
    const span = (h1 - h0 + 24) % 24, at = (hour - h0 + 24) % 24;
    if (at <= span && span > 0) return v0 + (v1 - v0) * (at / span);
  }
  return curve[0]![1];
}

/** 0 outside the hours, 1 inside, half an hour of fade at both ends. */
export function between(hour: number, from: number, to: number): number {
  const into = (hour - from + 24) % 24, length = (to - from + 24) % 24;
  return into > length ? 0 : Math.min(1, into * 2, (length - into) * 2);
}

/** Evenings of the week with a league or cup match: Wednesday, Saturday, Sunday. */
export const matchDay = (day: number): boolean => [2, 5, 6].includes(day % 7);
