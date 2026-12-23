import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

/** Only used for the programme's working titles; the desk names the segments itself. */
export const lexicon: Lexicon = {
  nouns: ['gündem', 'haber', 'bülten', 'yol', 'hava', 'şehir', 'sabah', 'akşam'],
  places: ['köprü', 'iskele', 'meydan', 'sahil'],
  adjectives: ['son', 'yeni', 'sıcak', 'güncel'],
  phrases: ['Son Dakika', 'Şehir Konuşuyor'],
  artists: { first: ['Nevin', 'Cengiz'], last: ['Tokgöz', 'Kavşak'], groups: ['Haber Merkezi'] },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Haber 34, 92 nokta 7. Şehirde ne oluyorsa, biraz abartarak.', en: 'Haber 34, 92 point 7. Whatever happens in town, slightly exaggerated.' },
  { tr: 'İstanbul uyumaz, biz de uyumayız. Haber 34.', en: 'İstanbul never sleeps, and neither do we. Haber 34.' },
  { tr: 'Önce biz duyarız, sonra mahalle. Haber 34.', en: 'We hear it first, then the neighbourhood. Haber 34.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Haber 34’tesiniz. Ayrılmayın, zaten köprüdesiniz, ayrılamazsınız.', en: 'You are listening to Haber 34. Stay with us; you are on the bridge, you cannot leave anyway.' },
  { tr: 'Haber ihbar hattımız açık. Komşu dedikodusu haber sayılmaz, ama deneyin.', en: 'Our tip line is open. Gossip about neighbours is not news, but do try.' },
  { tr: 'Az sonra devam ediyoruz. Nevin Hanım çayını tazeliyor.', en: 'Back in a moment. Nevin is topping up her tea.' },
  { tr: 'Haber 34: tarafsızız, iki yakaya da aynı derecede şikâyet ederiz.', en: 'Haber 34 is impartial: we complain about both shores equally.' },
];
