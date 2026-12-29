import type { QualityLevel } from '@contracts';
import type { Fit } from './calibration.ts';
import { LEVELS } from './quality.ts';

/** Another number at the end of the name, and everybody is measured again. The names before are cleared away. */
const KEY = 'owi.render.fit2', OLD = ['owi.render.cool', 'owi.render.fit1'];
const DAY = 86400e3;
/** Days an answer is believed: one that a search has found, one that nobody has measured, and a guess that stands in while the card is measured. */
export const BELIEF = 30, DOUBT = 3, MEANWHILE = 2 / 24;
/** An answer is good for so many times the pixels it was measured with. A smaller window only leaves the card more rest. */
const LARGER = 4 / 3;

/** `pixels` = those of the preset at scale 1 in the window of the search; only what a search has found has them. */
export interface Found extends Fit { pixels?: number }
/** `held` = a poorer preset was tried in play and was no faster: every further try would only cost two loading screens. */
export interface Answer extends Found { until: number; held?: boolean }

interface Note { card: string; /** By pictures a second. */ fits: Record<string, Answer> }

const read = (): Note | null => JSON.parse(localStorage.getItem(KEY) ?? 'null') as Note | null;

/**
 * What was found on this graphics card for so many pictures a second, so that the game does not search again at every start.
 * `pixels` = how many a preset has at scale 1 in the present window.
 */
export function recall(card: string, pictures: number, max: QualityLevel, pixels: (level: QualityLevel) => number, now: number): Answer | undefined {
  try {
    for (const name of OLD) localStorage.removeItem(name);
    const note = read(), fit = note?.card === card ? note.fits[pictures] : undefined, i = fit ? LEVELS.indexOf(fit.level) : -1;
    if (!fit || i < 0 || i > LEVELS.indexOf(max) || fit.until <= now) return undefined;
    return fit.pixels && pixels(fit.level) > fit.pixels * LARGER ? undefined : fit;
  } catch {
    return undefined;
  }
}

/** Writes an answer as it is, with the end it already has. */
export function restore(card: string, pictures: number, answer: Answer): void {
  try {
    const note = read(), fits = note?.card === card ? note.fits : {};
    localStorage.setItem(KEY, JSON.stringify({ card, fits: { ...fits, [pictures]: answer } } satisfies Note));
  } catch {
    // Storage is blocked: the search starts again next time.
  }
}

export function keep(card: string, pictures: number, found: Found, days: number, now: number): Answer {
  const answer = { ...found, ms: Math.round(found.ms * 10) / 10, until: now + days * DAY };
  restore(card, pictures, answer);
  return answer;
}

/**
 * The notes of one search. Measuring is the hardest minute a card has with us. Should card or tab die of it, the next start must not try the same again,
 * so the poorest preset the search has come down to is written down before a picture of it is weighed, and the answer takes its place.
 */
export class Attempt {
  readonly #card: string;
  readonly #pictures: number;
  #level: QualityLevel | undefined;
  /** The note stands in the memory. */
  #noted = false;

  constructor(card: string, pictures: number) {
    this.#card = card;
    this.#pictures = pictures;
  }

  /** Before every picture that is weighed, and as soon as the search changes the preset. Writes only what is new and not richer than before. */
  begin(level: QualityLevel, now: number): void {
    const poorer = !this.#level || LEVELS.indexOf(level) < LEVELS.indexOf(this.#level);
    if (this.#noted && !poorer) return;
    if (poorer) this.#level = level;
    this.#noted = true;
    this.#note(MEANWHILE, now);
  }

  end(found: Found, days: number, now: number): Answer {
    return keep(this.#card, this.#pictures, found, days, now);
  }

  /** Nobody waited for the answer: the next start asks again. A page that comes back after all goes on with its search, and with its note. */
  breakOff(now: number): void {
    this.#note(0, now);
    this.#noted = false;
  }

  /** The card is gone. */
  fail(now: number): void {
    this.#note(DOUBT, now);
  }

  #note(days: number, now: number): void {
    if (this.#noted) keep(this.#card, this.#pictures, { level: this.#level!, scale: 1, ms: 0 }, days, now);
  }
}
