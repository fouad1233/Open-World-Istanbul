/** One small street scene per file in `events/`; found by folder scan. */
import type { LatLon, LocalText, WeatherId } from '@contracts';
import type { Stage } from './stage.ts';

/** What the director knows when it picks. */
export interface Situation {
  hour: number;
  /** Game day; day % 7 = weekday, 0 is Monday. */
  day: number;
  weather: WeatherId;
  /** 0..1 lying snow. */
  snow: number;
  district: string;
}

export interface CityEvent {
  id: string;
  title: LocalText;
  /** Share among the events that fit; 1 = ordinary. */
  weight: number;
  /** Real seconds before it may happen again. */
  cooldown: number;
  /** Real seconds it lasts. */
  seconds: number;
  /** 0 = not now, 1 = fits, more = fits especially well. */
  chance(s: Situation): number;
  /** `road` = on a carriageway, `walk` = beside it facing it, `shore` = at the water facing it, or one fixed place. */
  site: 'road' | 'walk' | 'shore' | LatLon;
  /** What a fixed place looks at across the water: the scene moves from `site` towards it to the edge of the quay. */
  facing?: LatLon;
  /** Metres from the player where it may begin. */
  distance: readonly [number, number];
  /** Builds the scene. Everything made through the stage is cleared away by the director. */
  play(stage: Stage): void;
}

export const hours = (s: Situation, from: number, to: number): boolean => (s.hour - from + 24) % 24 <= (to - from + 24) % 24;
export const fair = (s: Situation): boolean => s.weather !== 'rain' && s.weather !== 'storm' && s.weather !== 'snow';
