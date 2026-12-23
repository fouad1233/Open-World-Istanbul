import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['gece', 'vapur', 'sis', 'ay', 'yağmur', 'çay', 'fener', 'dalga', 'uyku', 'kedi', 'balkon', 'mektup', 'iskele', 'sessizlik', 'rıhtım', 'ışık', 'martı', 'düş', 'pencere'],
  places: ['Boğaz', 'Kuzguncuk', 'Salacak', 'güverte', 'Kanlıca', 'iskele', 'balkon', 'Haydarpaşa', 'Ada', 'sokak'],
  adjectives: ['yavaş', 'ıslak', 'uykulu', 'son', 'uzak', 'ince', 'lacivert', 'yarım', 'sakin', 'puslu'],
  phrases: ['Saat Üç Buçuk', 'Bir Demli Çay', 'Son Sefer 00.45', 'Karşı Kıyı Uyudu', 'Kedi Pencerede', 'Kimse Yok Güvertede', 'İki Işık Arası', 'Sabaha Daha Var', 'Yağmur Üsküdar’da', 'Lodostan Sonra'],
  artists: {
    first: ['Nilüfer', 'Efe', 'Derya', 'Umut', 'İpek', 'Cihan', 'Nehir', 'Aras', 'Suna'],
    last: ['Karanfil', 'Rıhtım', 'Lacivert', 'Demli', 'Sisler', 'Uykucu', 'Fenerci', 'Yağmurlu'],
    groups: ['Üçüncü Dem', 'Lodos Üçlüsü', 'Güverte Altı', 'Ay Altı Kolektif', 'Mavi Termos', 'Gece Tarifesi', 'Kedi ve Balkon', 'İnce Belli'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Gece Vapuru, 89 nokta 9. Acelesi olmayanlara.', en: 'Night Ferry, 89 point 9. For those in no hurry.' },
  { tr: 'Şehir uyudu. Biz çay koyduk. Gece Vapuru.', en: 'The city is asleep. We have put the tea on. Night Ferry.' },
  { tr: 'Işığı kıs, sesi kısma. Gece Vapuru, 89 nokta 9.', en: 'Dim the light, not the sound. Night Ferry, 89 point 9.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Bu {artist} idi, “{title}”. Karşı kıyıda bir pencere daha söndü. Sırada {nextArtist}.', en: 'That was {artist}, “{title}”. Another window went dark on the far shore. Next, {nextArtist}.' },
  { tr: 'Ben Kaptan Nilüfer. Hava açık, deniz çarşaf gibi. Şimdi “{nextTitle}”.', en: 'Captain Nilüfer speaking. Clear skies, a sea like glass. Now, “{nextTitle}”.' },
  { tr: 'Uyuyamayan taksicilere, fırıncılara, nöbetçi eczacılara: “{nextTitle}”.', en: 'For the taxi drivers, the bakers and the chemists on night duty: “{nextTitle}”.' },
  { tr: 'Çayınız soğumadan bir şarkı daha. {nextArtist} geliyor.', en: 'One more song before your tea goes cold. Here is {nextArtist}.' },
  { tr: 'Köprünün ışıkları suda titriyor. Biz de biraz. “{nextTitle}”.', en: 'The bridge lights tremble on the water. So do we, a little. “{nextTitle}”.' },
];
