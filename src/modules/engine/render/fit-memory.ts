import type { QualityLevel } from '@contracts';
import type { Fit } from './calibration.ts';
import { LEVELS } from './quality.ts';

/** Another number at the end of the name, and everybody is measured again. The names before are cleared away. */
const KEY = 'owi.render.fit1', OLD = ['owi.render.cool'];
const DAY = 86400e3;
/** Days an answer is believed: one that was measured, a preset that a bad ride has forced, and a guess that stands in while the card is measured. */
export const BELIEF = 30, DOUBT = 3, MEANWHILE = 2 / 24;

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

/**
 * The notes of one search. Measuring is the hardest minute a card has with us. Should card or tab die of it, the next start must not try the same again,
 * so the guess is written down before the first picture is weighed, and the answer takes its place.
 */
export class Attempt {
  readonly #card: string;
  readonly #pictures: number;
  readonly #guess: Fit;
  #begun = false;

  constructor(card: string, pictures: number, guess: QualityLevel) {
    this.#card = card;
    this.#pictures = pictures;
    this.#guess = { level: guess, scale: 1, ms: 0 };
  }

  /** Before every picture that is weighed; only the first call writes. */
  begin(now?: number): void {
    if (this.#begun) return;
    this.#begun = true;
    keep(this.#card, this.#pictures, this.#guess, MEANWHILE, now);
  }

  end(answer: Fit, now?: number): void {
    keep(this.#card, this.#pictures, answer, BELIEF, now);
  }

  /** Nobody waited for the answer: the next start asks again. */
  breakOff(now?: number): void {
    if (this.#begun) keep(this.#card, this.#pictures, this.#guess, 0, now);
  }

  /** The card is gone. */
  fail(now?: number): void {
    if (this.#begun) keep(this.#card, this.#pictures, this.#guess, DOUBT, now);
  }
}
