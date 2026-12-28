/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Fırtına FM, 104 nokta 6. Yerinde duramayan radyo!', en: 'Storm FM, 104 point 6. The radio that cannot sit still!' },
  { tr: 'Haydi uşaklar! Fırtına FM.', en: 'Come on, lads! Storm FM.' },
  { tr: 'Dalga yüksek, ses daha yüksek. 104 nokta 6.', en: 'High waves, higher volume. 104 point 6.' },
  { tr: 'Fırtına FM: Trabzon’dan açıldık, rüzgâr nereye atarsa oradayız.', en: 'Storm FM: we sailed from Trabzon and go wherever the wind throws us.' },
];

export const links: readonly LocalText[] = [
  { tr: '“{title}” idi bu. Stüdyonun tavanı indi, komşular horona durdu.', en: 'That was “{title}”. The studio ceiling came down and the neighbours have started to dance.' },
  { tr: 'Ben Kaptan Temel. Tulum İskoçya’ya gitmiş, gayda olmuş, etek giymiş, bir daha da dönmemiş. Sırada “{nextTitle}”.', en: 'Captain Temel here. The tulum went to Scotland, became a bagpipe, put on a skirt and never came back. Next, “{nextTitle}”.' },
  { tr: 'Arabada horon tepmeyin da, süspansiyon sizin. Geliyor: {nextArtist}.', en: 'No dancing the horon in the car, it is your suspension. Here comes {nextArtist}.' },
  { tr: 'Hava durumu: yağmur. Yarın: yağmur. Öbür gün sürpriz: yağmur. “{nextTitle}”.', en: 'Weather: rain. Tomorrow: rain. The day after, a surprise: rain. “{nextTitle}”.' },
  { tr: 'Bizim kemençenin akrabaları kuzeyde otururmuş, hepsini misafir ettik. Şimdi {nextArtist} çalıyor!', en: 'Our kemençe has relatives up north, and we have invited them all. Now playing: {nextArtist}!' },
  { tr: 'Fadime aradı: “Sustur şunu, çocuk uyuyacak.” Çocuk da horonda. “{nextTitle}”.', en: 'Fadime rang: “Hush that thing, the baby needs sleep.” The baby is dancing too. “{nextTitle}”.' },
];
