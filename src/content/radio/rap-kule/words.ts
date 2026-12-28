/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Kule FM, 93 nokta 6. Yukarıdan bakıyoruz, aşağıdan konuşuyoruz.', en: 'Kule FM, 93 point 6. Looking from above, talking from below.' },
  { tr: 'Asansör yok, mazeret yok. Kule FM!', en: 'No lift, no excuses. Kule FM!' },
  { tr: 'Bas yüksek, kira daha yüksek. Kule FM.', en: 'The bass is high, the rent is higher. Kule FM.' },
  { tr: 'Altyapı bizden, sözler sizden. Kule FM.', en: 'We bring the beat, you bring the words. Kule FM.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Yo! Ben MC Asansörsüz. Sözü olan sıraya girsin, müzik hazır. Sırada {nextArtist}.', en: 'Yo! MC Asansörsüz here. If you have a verse, get in line, the music is ready. Next, {nextArtist}.' },
  { tr: '“{title}” bitti. Üstüne söz yazan kapıcıya bıraksın, altıncı kata çıkmasın.', en: '“{title}” is over. If you wrote a verse to it, leave it with the doorman, do not climb to the sixth floor.' },
  { tr: 'Anneler dikkat: çocuk “ben rapçi olacağım” dediyse panik yok, önce odasını toplasın. Geliyor: “{nextTitle}”.', en: 'Mums: if your kid says he will be a rapper, stay calm, make him tidy his room first. Here comes “{nextTitle}”.' },
  { tr: 'Stüdyo altıncı katta, ben hâlâ nefesleniyorum. Sen dinle: “{nextTitle}”.', en: 'The studio is on the sixth floor and I am still out of breath. You just listen: “{nextTitle}”.' },
  { tr: 'Atışmak serbest, çay parasını ödemeden gitmek yasak. “{nextTitle}” başlıyor.', en: 'Battles are allowed, leaving without paying for your tea is not. This is “{nextTitle}”.' },
  { tr: 'Tophane’den selam var, Kasımpaşa’dan cevap var, bizden de “{nextTitle}” var.', en: 'A shout from Tophane, an answer from Kasımpaşa, and from us: “{nextTitle}”.' },
];
