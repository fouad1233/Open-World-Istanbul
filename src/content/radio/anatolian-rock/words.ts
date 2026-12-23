import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['dağ', 'toprak', 'yol', 'turna', 'bozkır', 'kervan', 'taş', 'duman', 'ırmak', 'kartal', 'dervişler', 'gölge', 'yıldız', 'çoban', 'değirmen', 'kilim', 'at', 'gurbet', 'bulut', 'köprü'],
  places: ['yayla', 'Toros', 'han', 'ova', 'harman', 'Kapadokya', 'çeşme', 'pınar', 'dağ', 'köy'],
  adjectives: ['kara', 'mor', 'uzun', 'dumanlı', 'yanık', 'kayıp', 'dönen', 'suskun', 'paslı', 'eski', 'yaman'],
  phrases: ['Kır Atın Rüyası', 'Bize de Uğra', 'Ha Gayret', 'Elektrikli Harman', 'Ay Buluta Girdi', 'Dünya Bir Han', 'Tozlu Yolun Sonu', 'Yel Beni Götür', 'Uçan Kilim', 'Dokuz Dağın Ardı', 'Söyle Turnam', 'Mor Koyunlar'],
  artists: {
    first: ['Cemşit', 'Hasret', 'Dursun', 'Aytekin', 'Zöhre', 'Kamber', 'Sultan', 'Yavuz', 'Erkin', 'Ferhat'],
    last: ['Toroslu', 'Bozkırlı', 'Taşdelen', 'Kervancı', 'Karaduman', 'Yelesen', 'Çağlayan', 'Kilimci', 'Obalı'],
    groups: ['Dönen Dervişler', 'Uçan Kilimler', 'Mor Bozkır', 'Üç Turnalar', 'Elektro Kervan', 'Grup Toprakaltı', 'Kara Değirmen', 'Yedi Yel', 'Peribacaları'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Radyo Bozkır, 102 nokta 7. Bağlamanın fişi takılı.', en: 'Radio Steppe, 102 point 7. The saz is plugged in.' },
  { tr: 'Plak cızırdar, kalp cızlar. Radyo Bozkır.', en: 'The record crackles, the heart sizzles. Radio Steppe.' },
  { tr: 'Paçalar bol, tellerde yankı. 102 nokta 7!', en: 'Wide trousers, echo on the strings. 102 point 7!' },
  { tr: 'Radyo Bozkır: şehrin ortasında bin dönüm boşluk.', en: 'Radio Steppe: a thousand acres of nothing, right in the city.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Dinlediğiniz {artist} idi, “{title}”. Amfinin lambaları hâlâ sıcak. Sırada {nextArtist}.', en: 'That was {artist}, “{title}”. The valves are still warm. Next, {nextArtist}.' },
  { tr: 'Ben Cemşit Abi. Bu plağı 74’te bir minibüsün arkasında buldum. “{nextTitle}”, buyurun.', en: 'Cemşit here. I found this record in the back of a minibus in ’74. “{nextTitle}”, enjoy.' },
  { tr: 'Dokuz sekizlik sayamayan direksiyona vursun, o da olur. Geliyor: {nextArtist}.', en: 'If you cannot count nine-eight, just hit the steering wheel. Coming up: {nextArtist}.' },
  { tr: 'Annem “kıs şunu” derdi, kısmadım, radyocu oldum. “{nextTitle}”.', en: 'My mother used to say “turn that down”. I did not, and became a radio man. “{nextTitle}”.' },
  { tr: 'Köprüden geçerken camı aç, boğaz da duysun. {nextArtist} çalıyor.', en: 'Open the window on the bridge and let the strait hear it. Here is {nextArtist}.' },
];
