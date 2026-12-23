import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['yaz', 'gece', 'rüya', 'kalp', 'yalan', 'masal', 'rüzgâr', 'deniz', 'ateş', 'şeker', 'martı', 'simit', 'aşk', 'bahane', 'telefon', 'dans', 'selam', 'gülüş', 'dolunay', 'bavul'],
  places: ['sahil', 'Moda', 'Bebek', 'iskele', 'teras', 'ada', 'köprü', 'Beşiktaş', 'vapur', 'pencere'],
  adjectives: ['deli', 'tatlı', 'uykusuz', 'son', 'sessiz', 'mavi', 'çılgın', 'yalancı', 'güneşli', 'kırık'],
  phrases: ['Gel de Gör', 'Bana Ne', 'Hadi Oradan', 'Sorma Hiç', 'İki Çay Bir Sen', 'Trafikte Kaldım', 'Son Vapur Kaçtı', 'Ara Beni Pazartesi', 'Ayıp Ettin', 'Üstü Kalsın', 'Kapıda Bekletme', 'Bir Daha Söyle', 'Oldu Mu Şimdi'],
  artists: {
    first: ['Selin', 'Ceylan', 'Mert', 'Yonca', 'Kaan', 'Lale', 'Deniz', 'Ferah', 'Tuna', 'Nazlı', 'Berk', 'Şule'],
    last: ['Boğazlı', 'Şimşekli', 'Akmartı', 'Poyrazer', 'Kordon', 'Yakamozcu', 'Gülçalar', 'Simitçigil', 'Turnaz', 'Dalgakıran'],
    groups: ['Üç Vesait', 'Grup Aktarma', 'Son Durak', 'Kızlar Tramvayda', 'Martı Çetesi', 'Bir Buçuk Porsiyon', 'Akbilsizler'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Simit FM, 95 nokta 8. Çıtır çıtır pop!', en: 'Simit FM, 95 point 8. Pop with a crunch!' },
  { tr: 'İki kıta, tek frekans: Simit FM.', en: 'Two continents, one frequency: Simit FM.' },
  { tr: 'Trafik durur, Simit FM durmaz.', en: 'Traffic stops. Simit FM does not.' },
  { tr: 'Susamı bol, reklamı az. Simit FM!', en: 'Plenty of sesame, hardly any adverts. Simit FM!' },
];

export const links: readonly LocalText[] = [
  { tr: 'Az önce {artist} söyledi: “{title}”. Şimdi sesi açıyoruz, sırada {nextArtist} var!', en: 'That was {artist} with “{title}”. Turn it up, {nextArtist} is next!' },
  { tr: 'Ben Pelin Susam. Köprü kilit, sahil yolu kilit, kalbim açık. Geliyor: “{nextTitle}”.', en: 'Pelin Susam here. The bridge is jammed, the coast road is jammed, my heart is open. Here comes “{nextTitle}”.' },
  { tr: 'Üsküdar’dan Ayşe Hanım soruyor: “Bu şarkı kime?” Sana Ayşe Hanım, hepsi sana. {nextArtist}!', en: 'Ayşe from Üsküdar asks who this song is for. For you, Ayşe, they are all for you. {nextArtist}!' },
  { tr: 'Camları indir, komşu araba da dinlesin. “{nextTitle}” başlıyor.', en: 'Roll the windows down and let the next car listen. This is “{nextTitle}”.' },
  { tr: '{artist} bu şarkıyı vapurda yazmış, inmeyi unutmuş. Sırada {nextArtist}.', en: '{artist} wrote that one on the ferry and forgot to get off. Next: {nextArtist}.' },
  { tr: 'Hava 24 derece, çay 90 derece, sen kaç derecesin? Simit FM’de sıra “{nextTitle}” şarkısında.', en: 'Air 24 degrees, tea 90 degrees, and how hot are you? On Simit FM now: “{nextTitle}”.' },
];
