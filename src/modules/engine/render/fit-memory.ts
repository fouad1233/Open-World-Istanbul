import type { QualityLevel } from '@contracts';
import type { Fit } from './calibration.ts';
import { LEVELS } from './quality.ts';

/** Another number at the end of the name, and everybody is measured again. The names before are cleared away. */
const KEY = 'owi.render.fit1', OLD = ['owi.render.cool'];
const DAY = 86400e3;
/** Days an answer is believed: one that was measured, and a preset that a bad ride has forced. */
export const BELIEF = 30, DOUBT = 3;

interface Note { card: string; /** By pictures a second. */ fits: Record<string, Fit & { until: number }> }

const read = (): Note | null => JSON.parse(localStorage.getItem(KEY) ?? 'null') as Note | null;

/** What was found on this graphics card for so many pictures a second, so that the game does not search again at every start. */
export function recall(card: string, pictures: number, max: QualityLevel, now = Date.now()): Fit | undefined {
  try {
    for (const name of OLD) localStorage.removeItem(name);
    const note = read(), fit = note?.card === card ? note.fits[pictures] : undefined, i = fit ? LEVELS.indexOf(fit.level) : -1;
    return fit && i >= 0 && i <= LEVELS.indexOf(max) && fit.until > now ? { level: fit.level, scale: fit.scale, ms: fit.ms } : undefined;
  } catch {
    return undefined;
  }
}

export function keep(card: string, pictures: number, { level, scale, ms }: Fit, days: number, now = Date.now()): void {
  try {
    const note = read(), fits = note?.card === card ? note.fits : {};
    localStorage.setItem(KEY, JSON.stringify({ card, fits: { ...fits, [pictures]: { level, scale, ms: Math.round(ms * 10) / 10, until: now + days * DAY } } } satisfies Note));
  } catch {
    // Storage is blocked: the search starts again next time.
  }
}
