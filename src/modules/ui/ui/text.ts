import type { ActionId, GameSettings, LocalText } from '@contracts';

export type Language = GameSettings['language'];

const NUMBERS: Record<Language, Intl.NumberFormat> = {
  tr: new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }),
  en: new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }),
};

/** `12.500 ₺` in Turkish, `₺12,500` in English. The space never breaks. */
export function formatMoney(amount: number, language: Language): string {
  const whole = Math.round(amount) || 0; // no "-0"
  const digits = NUMBERS[language].format(Math.abs(whole)), sign = whole < 0 ? '−' : '';
  return language === 'tr' ? `${sign}${digits}\u00a0₺` : `${sign}₺${digits}`;
}

/** An empty translation falls back to the other language: better a foreign word than a hole. */
export function pickText(text: LocalText, language: Language): string {
  return text[language] || text.tr || text.en || '';
}

export type TextPart = string | { action: ActionId };

/** Splits `Press {interact} to sit` into text and key caps. */
export function parseText(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(/\{([a-z][a-z-]*)\}/g)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push({ action: m[1] as ActionId });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
