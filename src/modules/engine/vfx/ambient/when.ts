import { smoothstep } from '@core';

/** What the ambient effects know about the moment. */
export interface Conditions {
  month: number;
  hour: number;
  /** 0..1 */
  night: number;
  /** m/s */
  wind: number;
  /** 0..1 */
  rain: number;
  snow: number;
}

/** Rate of every ambient effect right now; 0 = switched off. */
export const rates = {
  /** Stoves from October to April, most in the evening and early in the morning. */
  chimney: (c: Conditions) => (c.month >= 10 || c.month <= 4 ? 0.6 + 0.5 * c.night + 0.4 * c.snow : 0),
  /** The city turns its fountains off late at night and in a gale. */
  fountain: (c: Conditions) => (c.hour > 1 && c.hour < 7 ? 0 : 1 - smoothstep(9, 14, c.wind)),
  /** Ovens run before dawn and again for the evening bread. */
  bakery: (c: Conditions) => (c.hour > 4 && c.hour < 11 ? 1 : c.hour > 15 && c.hour < 20 ? 0.6 : 0),
  /** Leaves fall in October and November; a storm tears some off in any other month with leaves. */
  tree: (c: Conditions) => (c.month === 10 || c.month === 11 ? 0.25 + c.wind * 0.12 : c.month >= 4 && c.month <= 9 && c.wind > 11 ? 0.3 : 0),
  /** A few warm weeks around June, in dry and calm nights. */
  park: (c: Conditions) => (c.month === 6 || c.month === 5 ? smoothstep(0.6, 0.95, c.night) * (1 - smoothstep(4, 8, c.wind)) * (c.rain > 0.05 ? 0 : 1) * (c.month === 6 ? 1 : 0.6) : 0),
  /** Warm drains steam on cold nights. */
  manhole: (c: Conditions) => (c.month >= 11 || c.month <= 3 ? smoothstep(0.3, 0.9, c.night) * 0.8 : 0),
  /** Waves per second against the quays around the player. */
  wave: (c: Conditions) => smoothstep(9, 18, c.wind) * 1.6,
} satisfies Record<string, (c: Conditions) => number>;
