/** The soundscape as data: which sound belongs to which place, how loud, how often, from where. */
import { between, daily, matchDay, type Place } from './place.ts';

/** `head` has no direction; the others are placed towards what makes the sound. */
export type Source = 'head' | 'around' | 'far' | 'street' | 'shops' | 'water' | 'green' | 'church' | 'mosque' | 'tram' | 'stadium' | 'sky';

interface Common {
  id: string;
  source: Source;
  /** Who loses its voice first when there are too many. */
  priority: number;
  /** Loudness at level 1. */
  gain: number;
  /** 0..1 how much of it belongs here now. */
  level(p: Place): number;
}

/** A loop that fades with the level. */
export interface Bed extends Common { kind: 'bed' }

/** Single calls: at level 1 one every `every` seconds on average. `seconds` = how long it holds a voice. */
export interface Shot extends Common { kind: 'shot'; every: number; seconds: number }

export type Rule = Bed | Shot;

const TRAFFIC_HOURS = [[0, 0.3], [4, 0.12], [8, 1], [11, 0.75], [18, 1], [21, 0.65]] as const;
const PEOPLE_HOURS = [[1, 0.15], [5, 0.04], [9, 0.7], [13, 1], [17, 0.95], [20, 0.9], [23, 0.45]] as const;
const dry = (p: Place): number => Math.max(0, 1 - p.rain * 1.4);
const outside = (p: Place): number => (p.indoors ? 0.12 : 1);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
/** 1 up close, 0 at `far` metres and beyond. */
const near = (d: number, far: number): number => clamp01(1 - d / far);
/** What rises from the street is thinner high above it. */
const low = (p: Place): number => 1 - 0.7 * clamp01((p.height - 8) / 70);

export const traffic = (p: Place): number => clamp01(p.traffic * daily(TRAFFIC_HOURS, p.hour) * (1 - 0.4 * p.snow));
export const crowd = (p: Place): number => clamp01(p.people * daily(PEOPLE_HOURS, p.hour) * (0.35 + 0.65 * dry(p)));

const bed = (id: string, source: Source, priority: number, gain: number, level: Bed['level']): Bed => ({ kind: 'bed', id, source, priority, gain, level });
const shot = (id: string, source: Source, priority: number, gain: number, every: number, seconds: number, level: Shot['level']): Shot => ({ kind: 'shot', id, source, priority, gain, every, seconds, level });

export const RULES: readonly Rule[] = [
  bed('ambience.traffic', 'street', 6, 0.75, (p) => traffic(p) * low(p) * outside(p) + (p.height > 25 && !p.indoors ? 0.2 : 0)),
  bed('people.crowd', 'around', 7, 0.8, (p) => clamp01(crowd(p) * 1.1 - 0.12) * low(p) * outside(p)),
  bed('people.market', 'shops', 8, 0.8, (p) => p.market * between(p.hour, 8, 19) * (0.4 + 0.6 * dry(p)) * outside(p)),
  bed('people.cafe', 'shops', 6, 0.7, (p) => p.cafes * between(p.hour, 8, 1) * (0.3 + 0.7 * dry(p)) * low(p) * outside(p)),
  bed('people.construction', 'far', 3, 0.6, (p) => (p.day % 7 === 6 ? 0 : p.construction * between(p.hour, 8.5, 17.5) * dry(p) * outside(p))),
  bed('ambience.shop-music', 'shops', 4, 0.45, (p) => clamp01(p.shops - 0.25) * between(p.hour, 10, 22) * low(p) * outside(p)),
  bed('animal.crickets', 'green', 4, 0.5, (p) => (p.season === 'summer' || p.season === 'spring' ? p.green * between(p.hour, 20, 5) * dry(p) * outside(p) : 0)),
  bed('animal.cicadas', 'green', 4, 0.45, (p) => (p.season === 'summer' ? p.green * between(p.hour, 10, 18) * dry(p) * outside(p) : 0)),
  bed('ambience.tower-wind', 'head', 5, 0.8, (p) => (p.indoors ? 0 : clamp01((p.height - 12) / 50 + (p.altitude - 80) / 160) * clamp01(0.35 + p.wind / 14))),
  bed('ambience.awning-rain', 'shops', 7, 0.8, (p) => (p.indoors ? 0 : p.rain * clamp01(p.shops * 1.5 + p.cafes))),
  bed('ambience.surf', 'water', 6, 0.9, (p) => p.water * clamp01((p.wind - 4) / 9) * low(p) * outside(p)),
  bed('ambience.room', 'head', 9, 0.6, (p) => (p.indoors ? 1 : 0)),

  shot('animal.gull', 'water', 3, 0.8, 7, 2, (p) => p.water * between(p.hour, 5.5, 21) * dry(p) * outside(p)),
  shot('animal.gull-laugh', 'sky', 2, 0.7, 30, 3, (p) => p.water * between(p.hour, 5.5, 22) * dry(p) * outside(p)),
  shot('horn.ferry', 'water', 5, 0.55, 75, 4, (p) => p.water * (p.fog ? 1 : 0.7 * between(p.hour, 6.5, 23.5)) * outside(p)),
  shot('home.tea-spoon', 'shops', 3, 0.5, 6, 2, (p) => p.cafes * between(p.hour, 7, 24) * outside(p)),
  shot('ambience.market-cry', 'shops', 6, 0.9, 9, 3, (p) => p.market * between(p.hour, 8.5, 19) * dry(p) * outside(p)),
  shot('rail.tram-bell', 'tram', 5, 0.7, 40, 2, (p) => near(p.tram, 120) * between(p.hour, 6, 24) * outside(p)),
  shot('ambience.children', 'far', 3, 0.7, 14, 3, (p) => p.back * between(p.hour, 10, 20.5) * dry(p) * (1 - p.snow * 0.3) * outside(p)),
  shot('ambience.football', 'stadium', 6, 0.9, 25, 6, (p) => (matchDay(p.day) ? between(p.hour, 20, 22.5) * Math.max(0.35 * (1 - p.green * 0.5), near(p.stadium, 2500)) : 0) * outside(p)),
  shot('ambience.church-bell', 'church', 6, 0.9, 3.5, 4, (p) => (p.day % 7 === 6 ? between(p.hour, 9.8, 10.4) : 0.6 * between(p.hour, 17.9, 18.15)) * near(p.church, 500) * outside(p)),
  shot('animal.sparrow', 'green', 2, 0.6, 3, 1, (p) => Math.max(p.green, 0.4 * p.back) * daily([[4, 0], [6, 1], [9, 0.5], [17, 0.35], [20.5, 0]], p.hour) * dry(p) * outside(p)),
  shot('animal.pigeon', 'mosque', 2, 0.6, 8, 2, (p) => near(p.mosque, 90) * between(p.hour, 6, 19) * dry(p) * outside(p)),
  shot('animal.crow', 'far', 1, 0.6, 28, 2, (p) => Math.max(p.green, 0.3) * between(p.hour, 6, 19) * outside(p) * low(p)),
  shot('animal.dog', 'far', 2, 0.7, 35, 2, (p) => p.back * between(p.hour, 22, 6) * outside(p)),
  shot('animal.cat', 'around', 1, 0.6, 50, 2, (p) => p.back * between(p.hour, 21, 5) * dry(p) * outside(p)),
];
