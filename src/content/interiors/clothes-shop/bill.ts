import type { CharacterLook, LocalText } from '@contracts';

interface Line {
  name: LocalText;
  price: number;
}

const PRICES: Readonly<Record<'top' | 'bottom' | 'shoes' | 'hat', Line>> = {
  top: { name: { tr: 'üst', en: 'top' }, price: 1200 },
  bottom: { name: { tr: 'alt', en: 'bottoms' }, price: 1100 },
  shoes: { name: { tr: 'ayakkabı', en: 'shoes' }, price: 2400 },
  hat: { name: { tr: 'şapka', en: 'hat' }, price: 450 },
};

/** What somebody wears and has not paid: every piece that differs from the look they came in with. Taking a hat off is free. */
export function billOf(paid: CharacterLook, worn: CharacterLook): { total: number; text: LocalText } {
  const other = (a: object | undefined, b: object | undefined): boolean => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null);
  const lines: Line[] = [];
  if (other(paid.top, worn.top)) lines.push(PRICES.top);
  if (other(paid.bottom, worn.bottom)) lines.push(PRICES.bottom);
  if (other(paid.shoes, worn.shoes)) lines.push(PRICES.shoes);
  if (worn.hat && worn.hat.style !== 'none' && other(paid.hat, worn.hat)) lines.push(PRICES.hat);
  return { total: lines.reduce((sum, l) => sum + l.price, 0), text: { tr: lines.map((l) => l.name.tr).join(', '), en: lines.map((l) => l.name.en).join(', ') } };
}
