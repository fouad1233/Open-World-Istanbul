import type { Rng, WeatherId } from '@contracts';

type Chances = Partial<Record<WeatherId, number>>;

/** What usually follows what over Istanbul. Rain always announces itself with a grey sky. */
const NEXT: Record<WeatherId, Chances> = {
  clear: { 'few-clouds': 6, clear: 3, lodos: 1, fog: 0.8 },
  'few-clouds': { clear: 5, 'few-clouds': 3, overcast: 3, lodos: 0.8 },
  overcast: { rain: 4, 'few-clouds': 4, snow: 1.5, overcast: 1 },
  rain: { overcast: 5, storm: 1.6, 'few-clouds': 2.5 },
  storm: { rain: 5, overcast: 3 },
  fog: { clear: 4, 'few-clouds': 4 },
  snow: { overcast: 5, snow: 1 },
  // The lodos nearly always ends in rain.
  lodos: { overcast: 5, rain: 3, 'few-clouds': 2 },
};

/** Shortest and longest stay in game hours. */
const STAY: Record<WeatherId, readonly [number, number]> = {
  clear: [7, 18], 'few-clouds': [6, 14], overcast: [3, 8], rain: [2, 6], storm: [1, 2.5], fog: [2, 4.5], snow: [4, 10], lodos: [5, 12],
};

export interface Step {
  weather: WeatherId;
  /** Game hours it stays. */
  hours: number;
}

/** Share of a kind of weather in a month: snow only in winter, fog mostly in spring and autumn. */
export function seasonFactor(weather: WeatherId, month: number): number {
  const winter = Math.cos(((month - 1) / 12) * Math.PI * 2) * 0.5 + 0.5;
  switch (weather) {
    case 'snow': return month <= 3 || month === 12 ? 1 : 0;
    case 'rain': case 'overcast': return 0.35 + 0.9 * winter;
    case 'storm': return month >= 5 && month <= 10 ? 1.3 : 0.7;
    case 'fog': return month >= 3 && month <= 5 ? 1.6 : month >= 10 ? 1.2 : 0.4;
    case 'lodos': return 0.4 + winter;
    default: return 1.2 - 0.6 * winter;
  }
}

export function nextWeather(current: WeatherId, month: number, hour: number, rng: Rng): Step {
  const chances: Chances = {};
  for (const [id, chance] of Object.entries(NEXT[current]) as Array<[WeatherId, number]>) {
    // Fog forms at night and in the early morning.
    const time = id === 'fog' ? (hour < 8 || hour > 22 ? 2 : 0.1) : 1;
    chances[id] = chance * seasonFactor(id, month) * time;
  }
  const weather = rng.weighted(chances);
  return { weather, hours: rng.range(...STAY[weather]) };
}
