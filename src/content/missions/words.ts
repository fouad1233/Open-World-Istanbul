import type { LocalText } from '@contracts';

/** Turkish first, as people in the city would say it. */
export const t = (tr: string, en: string): LocalText => ({ tr, en });

/** `Ali: "..."` lines of one speaker. */
export interface Line {
  who: string;
  text: LocalText;
}

export const pickOne = <T>(list: readonly T[], rng: { int(a: number, b: number): number }): T => list[rng.int(0, list.length - 1)]!;

/** Lira in a sentence of either language. */
export const lira = (n: number): LocalText => ({ tr: `${Math.round(n)} ₺`, en: `₺${Math.round(n)}` });
