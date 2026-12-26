import type { WeatherId } from '@contracts';

/** Every number that makes a kind of weather. Two looks can be mixed number by number. */
export interface WeatherLook {
  /** 0..1 share of the sky covered by the low cloud layer. */
  cover: number;
  /** 0 = separate heaps, 1 = one flat grey blanket. */
  blanket: number;
  /** Bottom and thickness of the low clouds in metres. */
  cloudBase: number;
  cloudDepth: number;
  /** 0..1 high ice clouds. */
  cirrus: number;
  /** 0..1 how much of the sun is lost in the clouds for the whole city. */
  overcast: number;
  /** Brightness of the grey sky; storms are darker. */
  greyness: number;
  /** Aerosol extinction per metre at sea level. */
  haze: number;
  /** Fog and rain curtains: extinction per metre at sea level and the height where it has thinned out. */
  mist: number;
  mistHeight: number;
  /** Wind speed in m/s, direction it blows TO in degrees (0 = north, clockwise), and gustiness 0..1. */
  wind: number;
  windTo: number;
  gust: number;
  rain: number;
  snow: number;
  /** Lightning strikes per minute. */
  strikes: number;
}

const FAIR: WeatherLook = {
  cover: 0.24, blanket: 0, cloudBase: 1500, cloudDepth: 900, cirrus: 0.3, overcast: 0, greyness: 1, haze: 1e-4, mist: 0, mistHeight: 1500,
  // The poyraz from the Black Sea blows down the Bosphorus most of the year.
  wind: 4, windTo: 215, gust: 0.25, rain: 0, snow: 0, strikes: 0,
};

export const LOOKS: Record<WeatherId, WeatherLook> = {
  clear: FAIR,
  'few-clouds': { ...FAIR, cover: 0.47, cloudDepth: 1300, cirrus: 0.5, haze: 1.15e-4, wind: 5 },
  overcast: { ...FAIR, cover: 0.97, blanket: 0.8, cloudBase: 1100, cloudDepth: 900, cirrus: 0, overcast: 0.93, greyness: 1.28, haze: 1.3e-4, mist: 5e-5, wind: 6, gust: 0.35 },
  rain: { ...FAIR, cover: 1, blanket: 0.9, cloudBase: 800, cloudDepth: 1100, cirrus: 0, overcast: 0.98, greyness: 0.85, haze: 1.3e-4, mist: 4.2e-4, mistHeight: 380, wind: 8, gust: 0.45, rain: 0.65 },
  storm: { ...FAIR, cover: 1, blanket: 0.55, cloudBase: 700, cloudDepth: 2200, cirrus: 0, overcast: 1, greyness: 0.42, haze: 1.3e-4, mist: 6e-4, mistHeight: 330, wind: 15, windTo: 205, gust: 0.9, rain: 1, strikes: 7 },
  // Sea fog lies in the strait; bridges, towers and minarets stick out of it.
  fog: { ...FAIR, cover: 0.3, cirrus: 0.35, overcast: 0.45, haze: 1.6e-4, mist: 0.013, mistHeight: 55, wind: 1.2, gust: 0.1 },
  snow: { ...FAIR, cover: 1, blanket: 0.95, cloudBase: 700, cloudDepth: 900, cirrus: 0, overcast: 0.97, greyness: 1.05, haze: 1e-4, mist: 1.1e-3, mistHeight: 420, wind: 6, gust: 0.5, snow: 0.8 },
  lodos: { ...FAIR, cover: 0.4, cloudBase: 1800, cloudDepth: 700, cirrus: 0.95, haze: 5.5e-5, wind: 19, windTo: 20, gust: 0.8 },
};

const KEYS = Object.keys(FAIR) as Array<keyof WeatherLook>;
/** Mixed by their logarithm: fog that thins from 0.013 to 0.0001 should not stay thick until the last second. */
const LOGARITHMIC = new Set<keyof WeatherLook>(['haze', 'mist', 'mistHeight']);
const TINY = 1e-6;

export function mixLooks(a: WeatherLook, b: WeatherLook, t: number, out: WeatherLook): WeatherLook {
  for (const key of KEYS) {
    if (key === 'windTo') out.windTo = a.windTo + ((((b.windTo - a.windTo) % 360) + 540) % 360 - 180) * t;
    else if (LOGARITHMIC.has(key)) {
      const v = Math.exp(Math.log(a[key] + TINY) * (1 - t) + Math.log(b[key] + TINY) * t) - TINY;
      out[key] = v < 1e-9 ? 0 : v;
    } else out[key] = a[key] + (b[key] - a[key]) * t;
  }
  return out;
}
