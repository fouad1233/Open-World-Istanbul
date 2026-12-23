import type { LocalText } from '@contracts';

/** A length everybody in the city knows, in metres. */
const YARDSTICKS: ReadonlyArray<{ metres: number; say(times: { tr: string; en: string }): LocalText }> = [
  { metres: 450_000, say: (n) => ({ tr: `Ankara’ya ${n.tr}varacak kadar yol.`, en: `Enough to reach Ankara${n.en}.` }) },
  { metres: 30_000, say: (n) => ({ tr: `Boğaz’ı baştan sona ${n.tr}geçecek kadar yol.`, en: `Enough for the whole Bosphorus${n.en}.` }) },
  { metres: 6_500, say: (n) => ({ tr: `Kara surlarını boydan boya ${n.tr}dolaşacak kadar yol.`, en: `Enough to follow the land walls end to end${n.en}.` }) },
  { metres: 1_400, say: (n) => ({ tr: `İstiklal’i boydan boya ${n.tr}yürüyecek kadar yol.`, en: `Enough for İstiklal Street end to end${n.en}.` }) },
  { metres: 490, say: (n) => ({ tr: `Galata Köprüsü’nü ${n.tr}geçecek kadar yol.`, en: `Enough to cross Galata Bridge${n.en}.` }) },
];

export function comparison(metres: number): LocalText {
  const y = YARDSTICKS.find((s) => metres >= s.metres);
  if (!y) return { tr: 'Daha yolun başındasın.', en: 'You have only just set out.' };
  const n = Math.floor(metres / y.metres);
  return y.say(n === 1 ? { tr: '', en: '' } : { tr: `${n} kez `, en: `, ${n} times` });
}
