/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Galata Caz, 106 nokta 2. Yavaş konuşuruz, güzel çalarız.', en: 'Galata Caz, 106 point 2. We talk slowly and play nicely.' },
  { tr: 'Kulenin dibinde, saatin geç vaktinde: Galata Caz.', en: 'At the foot of the tower, late in the hour: Galata Caz.' },
  { tr: 'Burada solo uzun, reklam kısadır. Galata Caz.', en: 'Long solos, short adverts. Galata Caz.' },
  { tr: 'Anlamıyorsanız doğru yerdesiniz. Galata Caz.', en: 'If you do not get it, you are in the right place. Galata Caz.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Feridun ben… “{title}” dinlediniz, çalan {artist}. Alkışı içinizden yapabilirsiniz.', en: 'Feridun here… that was “{title}” by {artist}. You may clap inwardly.' },
  { tr: '“{title}” bitti, ayağım hâlâ tempo tutuyor. Neyse.', en: '“{title}” is over and my foot is still keeping time. Never mind.' },
  { tr: 'Az sonra “{nextTitle}”. Alkışı solodan sonra yapıyoruz, ortasında değil Nevzat Bey.', en: 'Coming: “{nextTitle}”. We clap after the solo, not during it, Nevzat Bey.' },
  { tr: 'Kedi yine piyanonun üstüne çıktı. İtiraf edeyim, akoru bizimkinden iyi.', en: 'The cat is on the piano again. I admit its chord beats ours.' },
  { tr: 'Hesabı getiren garson da dinlemeye kaldı. Onun için “{nextTitle}”.', en: 'The waiter who brought the bill stayed to listen. For him: “{nextTitle}”.' },
  { tr: 'Kuleden son turist de indi, geriye müzik kaldı. Sırada {nextArtist}.', en: 'The last tourist has come down from the tower; what remains is the music. Next, {nextArtist}.' },
];
