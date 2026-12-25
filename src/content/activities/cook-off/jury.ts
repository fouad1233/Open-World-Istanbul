import type { ItemDef, LocalText, Rng } from '@contracts';

export interface Theme { id: string; text: LocalText; fits(item: ItemDef): boolean }

const named = (...words: string[]) => (i: ItemDef): boolean => words.some((w) => i.id.includes(w));

export const THEMES: readonly Theme[] = [
  { id: 'sea', text: { tr: 'Boğaz’dan ne çıktıysa', en: 'Whatever the Bosphorus gives' }, fits: named('fish', 'mussel', 'shrimp', 'calamari') },
  { id: 'dough', text: { tr: 'Hamur işi', en: 'Pastry and dough' }, fits: named('borek', 'pide', 'simit', 'pogaca', 'lahmacun', 'gozleme', 'bread', 'manti', 'acma') },
  { id: 'sweet', text: { tr: 'Tatlı yiyelim, tatlı konuşalım', en: 'Sweet on the tongue' }, fits: named('baklava', 'lokum', 'sutlac', 'kunefe', 'dondurma', 'cake', 'pudding', 'halva', 'kazandibi', 'tulumba') },
  { id: 'pot', text: { tr: 'Anne tenceresi', en: 'From mother’s pot' }, fits: named('soup', 'rice', 'pilav', 'stew', 'dolma', 'sarma', 'beans', 'menemen', 'kofte', 'meatball') },
];

export interface Verdict { points: number[]; words: LocalText[] }

const HIGH: readonly LocalText[] = [{ tr: 'Tabağı sıyırdım, sıra kaşıkta.', en: 'I have licked the plate; the spoon is next.' }, { tr: 'Annem duymasın, onunkinden güzel.', en: 'Don’t tell my mother: better than hers.' }, { tr: 'Tarifini ver, dükkânı açıyoruz.', en: 'Give me the recipe, we are opening a shop.' }];
const MIDDLE: readonly LocalText[] = [{ tr: 'Fena değil, tuzu bir tık.', en: 'Not bad. A pinch of salt.' }, { tr: 'Karnımı doyurdu, gönlümü yarım bıraktı.', en: 'It filled the stomach and half the heart.' }];
const LOW: readonly LocalText[] = [{ tr: 'Bunu kediye verdim, bana geri verdi.', en: 'I gave it to the cat. The cat gave it back.' }, { tr: 'Marketten aldın bunu sen.', en: 'You bought this at the shop.' }];

/** Three tongues: the theme, the work that went into it, and the mood of the judge. `made` = came out of the player's own kitchen. */
export function taste(item: ItemDef, theme: Theme, made: boolean, rng: Rng): Verdict {
  const base = 3.2 + (theme.fits(item) ? 3 : 0) + (made ? 2.2 : 0) + Math.min(1.4, item.price / 260);
  const points = [0, 1, 2].map(() => Math.max(1, Math.min(10, Math.round(base + rng.range(-1.2, 1.2)))));
  return { points, words: points.map((p) => rng.pick(p >= 8 ? HIGH : p >= 5 ? MIDDLE : LOW)) };
}
