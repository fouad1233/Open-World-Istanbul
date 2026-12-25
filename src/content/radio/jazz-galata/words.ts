import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['kule', 'kadeh', 'sis', 'martı', 'merdiven', 'kedi', 'yağmur', 'pencere', 'plak', 'gece', 'tünel', 'fener', 'duman', 'boğaz', 'nota'],
  places: ['Galata', 'Tünel', 'Kuledibi', 'rıhtım', 'pasaj', 'mahzen', 'köprü', 'Pera', 'balkon'],
  adjectives: ['mavi', 'geç', 'sisli', 'yalnız', 'buğulu', 'eski', 'aheste', 'dolambaçlı', 'loş'],
  phrases: ['Tünel Kapandı', 'Dokuzda Buluşalım', 'Hesap Lütfen', 'Kuledibi Blues', 'Yedi Sekizlik Yokuş', 'Kedi Piyanoda', 'Bir Kahve Daha', 'Pazartesi Caizdir', 'Aksak Vals Değil', 'Son Füniküler'],
  artists: {
    first: ['Nejat', 'Sevim', 'Orhan', 'Lerzan', 'Mithat', 'Füsun', 'Vedat', 'Canan'],
    last: ['Perdesiz', 'Tınılı', 'Kuledibili', 'Senkop', 'Kontrbasçı', 'Mırıldanır', 'Aksakoğlu'],
    groups: ['Galata Beşlisi', 'Tünel Üçlüsü', 'Mahzen Dörtlüsü', 'Lerzan Perdesiz Kuarteti', 'Aksak Ayak Topluluğu'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Galata Caz, 106 nokta 2. Yavaş konuşuruz, güzel çalarız.', en: 'Galata Caz, 106 point 2. We talk slowly and play nicely.' },
  { tr: 'Kulenin dibinde, saatin geç vaktinde: Galata Caz.', en: 'At the foot of the tower, late in the hour: Galata Caz.' },
  { tr: 'Burada solo uzun, reklam kısadır. Galata Caz.', en: 'Long solos, short adverts. Galata Caz.' },
  { tr: 'Anlamıyorsanız doğru yerdesiniz. Galata Caz.', en: 'If you do not get it, you are in the right place. Galata Caz.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Feridun ben… {artist} dinlediniz. Basçıyı uyandırmayın, güzel uyuyor.', en: 'Feridun here… that was {artist}. Do not wake the bassist, he is sleeping nicely.' },
  { tr: '“{title}”. Dokuz sekizlik sayıyordum, onda kayboldum. Neyse.', en: '“{title}”. I was counting in nine and got lost at ten. Never mind.' },
  { tr: 'Sırada {nextArtist}. Davulcu süpürgeleri evden getirmiş, annesi arıyor.', en: 'Next, {nextArtist}. The drummer brought the brushes from home and his mother is calling.' },
  { tr: 'Az sonra “{nextTitle}”. Alkışı solodan sonra yapıyoruz, ortasında değil Nevzat Bey.', en: 'Coming: “{nextTitle}”. We clap after the solo, not during it, Nevzat Bey.' },
  { tr: 'Kedi yine piyanonun üstüne çıktı. İtiraf edeyim, akoru bizimkinden iyi.', en: 'The cat is on the piano again. I admit its chord beats ours.' },
  { tr: 'Hesabı getiren garson da dinlemeye kaldı. Onun için “{nextTitle}”.', en: 'The waiter who brought the bill stayed to listen. For him: “{nextTitle}”.' },
];
