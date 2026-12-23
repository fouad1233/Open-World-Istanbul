import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['hamsi', 'dalga', 'yayla', 'fındık', 'çay', 'yağmur', 'sis', 'takım', 'horon', 'kemençe', 'dere', 'martı', 'fırtına', 'inek', 'lahana', 'mısır', 'tulum', 'sevdalık', 'kayık', 'yol'],
  places: ['yayla', 'Rize', 'dere', 'Ayder', 'iskele', 'Sürmene', 'çay bahçesi', 'Kaçkar', 'Hopa', 'liman'],
  adjectives: ['deli', 'yeşil', 'sisli', 'ıslak', 'kara', 'dik', 'coşkun', 'inatçı', 'hırçın', 'taze'],
  phrases: ['Ha Uşağum Ha', 'Oy Nanni Nanni', 'Dere Aldı Terluği', 'İneğum Sarıkız', 'Yaylaya Vuran Sis', 'Takayı Kim Bağladı', 'Gel Da Horona', 'Mısır Ekmeği Sıcak', 'Uy Sevduğum', 'Hamsi Kavağa Çıktı'],
  artists: {
    first: ['Temel', 'Fadime', 'Dursun', 'İdris', 'Emine', 'Yunus', 'Hacer', 'Cemal', 'Sevim', 'Kemal Reis'],
    last: ['Hamsioğlu', 'Fındıkçı', 'Kaçkarlı', 'Uşakgil', 'Dereboyu', 'Takacı', 'Çaylak', 'Yaylalı', 'Poyrazoğlu'],
    groups: ['Grup Dalgakıran', 'Sisli Yayla Uşakları', 'Yedi Vuruş Horon Ekibi', 'Takalar', 'Fındık Kabuğu'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Fırtına FM, 104 nokta 6. Yerinde duramayan radyo!', en: 'Storm FM, 104 point 6. The radio that cannot sit still!' },
  { tr: 'Haydi uşaklar! Fırtına FM.', en: 'Come on, lads! Storm FM.' },
  { tr: 'Dalga yüksek, ses daha yüksek. 104 nokta 6.', en: 'High waves, higher volume. 104 point 6.' },
  { tr: 'Fırtına FM: yedide vurur, yedide kaldırır.', en: 'Storm FM: it strikes on seven and lifts you on seven.' },
];

export const links: readonly LocalText[] = [
  { tr: '{artist} idi bu, “{title}”. Stüdyonun tavanı indi, komşular horona katıldı. Sırada {nextArtist}!', en: 'That was {artist}, “{title}”. The studio ceiling came down and the neighbours joined the dance. Next, {nextArtist}!' },
  { tr: 'Ben Kaptan Temel. Gemiyi Kadıköy’e yanaştırdım sandım, meğer Karaköy imiş. Neyse, “{nextTitle}”.', en: 'Captain Temel here. I thought I had docked at Kadıköy; it was Karaköy. Anyway, “{nextTitle}”.' },
  { tr: 'Arabada horon tepmeyin da, süspansiyon sizin. Geliyor: {nextArtist}.', en: 'No dancing the horon in the car, it is your suspension. Here comes {nextArtist}.' },
  { tr: 'Hava durumu: yağmur. Yarın: yağmur. Öbür gün sürpriz: yağmur. “{nextTitle}”.', en: 'Weather: rain. Tomorrow: rain. The day after, a surprise: rain. “{nextTitle}”.' },
  { tr: 'Bir dinleyici hamsili pilav tarifi istemiş. Burası radyo uşağum, kokusu gitmiyor. {nextArtist}!', en: 'A listener wants the recipe for anchovy rice. This is radio, lad, the smell does not travel. {nextArtist}!' },
  { tr: 'Fadime aradı: “Kemençeyi sustur, çocuk uyuyacak.” Çocuk da horonda. “{nextTitle}”.', en: 'Fadime rang: “Hush that fiddle, the baby needs sleep.” The baby is dancing too. “{nextTitle}”.' },
];
