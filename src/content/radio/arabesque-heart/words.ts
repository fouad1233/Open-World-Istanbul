import type { Lexicon } from '@kit/music/index.ts';
import type { LocalText } from '@contracts';

export const lexicon: Lexicon = {
  nouns: ['dert', 'kader', 'hasret', 'gözyaşı', 'sitem', 'yara', 'gece', 'mektup', 'vefa', 'sigara', 'gurbet', 'kalp', 'pişmanlık', 'yalnızlık', 'resim', 'veda', 'ah', 'kahır', 'ömür', 'yağmur'],
  places: ['meyhane', 'gurbet', 'otogar', 'köşe başı', 'Haydarpaşa', 'sokak', 'peron', 'pencere', 'Aksaray', 'minibüs'],
  adjectives: ['kırık', 'yalancı', 'zalim', 'vefasız', 'yaralı', 'kimsesiz', 'son', 'kara', 'yorgun', 'ıslak', 'garip'],
  phrases: ['Sen Bilmezsin', 'Yıktın Gittin', 'Bana Kader Deme', 'Allah Aşkına Dönme', 'Ben Zaten Yandım', 'Bir Selamı Çok Gördün', 'Gözün Aydın', 'Kime Ne Desem', 'Sor Bakalım Uyudum Mu', 'Batsın Bu Trafik', 'Adresin Bende Kaldı', 'Çayım Soğudu'],
  artists: {
    first: ['Ferdâi', 'Hicran', 'Müslüm Can', 'Kadersiz Ümit', 'Sevda', 'Azize', 'Cihangir', 'Gülizar', 'Yetim Orhan', 'Bülbül Naci'],
    last: ['Gönülsüz', 'Yaralıoğlu', 'Dertdaş', 'Sönmezateş', 'Hasretlik', 'Çileci', 'Karabahtlı', 'Sızlar', 'Gamlıgöz'],
    groups: ['Orkestra Efkâr', 'Kırık Kalpler Yaylıları', 'Son Otobüs', 'Minibüs Senfonisi', 'Dertliler Topluluğu'],
  },
};

export const slogans: readonly LocalText[] = [
  { tr: 'Radyo Efkâr, 91 nokta 4. Derdin varsa sesini aç.', en: 'Radio Gloom, 91 point 4. If you have a sorrow, turn it up.' },
  { tr: 'Mendil bizden, gözyaşı sizden. Radyo Efkâr.', en: 'We bring the tissues, you bring the tears. Radio Gloom.' },
  { tr: 'Mutlu musun? Yanlış frekans. 91 nokta 4.', en: 'Are you happy? Wrong frequency. 91 point 4.' },
  { tr: 'Radyo Efkâr: yağmur yağmasa da silecek çalışır.', en: 'Radio Gloom: the wipers run even when it is dry.' },
];

export const links: readonly LocalText[] = [
  { tr: '{artist} söyledi, “{title}”. Ben de iki dakika dışarı çıkıp geldim, gözüme bir şey kaçmış.', en: 'That was {artist}, “{title}”. I stepped out for two minutes. Something got in my eye.' },
  { tr: 'Ben Efkârlı Cevat. Dolmuşta ağlayan abi, yalnız değilsin. Sırada {nextArtist}.', en: 'Cevat the Gloomy here. Brother crying in the shared taxi, you are not alone. Next, {nextArtist}.' },
  { tr: 'Telefonda bir dinleyicimiz: “Abi neşeli bir şey çal.” Kapattım. Geliyor: “{nextTitle}”.', en: 'A listener rang: “Play something cheerful.” I hung up. Here comes “{nextTitle}”.' },
  { tr: 'Bu parçayı, üç yıldır mesajıma bakmayan birine armağan ediyorum. “{nextTitle}”.', en: 'This one goes to someone who has not read my message in three years. “{nextTitle}”.' },
  { tr: 'Köprü trafiği kırk dakika. Ağlamak için gayet yeterli. {nextArtist} çalıyor.', en: 'Forty minutes on the bridge. Plenty of time to cry. Here is {nextArtist}.' },
  { tr: 'Doktor “tuzu kes” dedi, gözyaşında da tuz varmış. Kesemiyorum. {nextArtist}.', en: 'The doctor said cut down on salt. Tears are salty. I cannot. {nextArtist}.' },
];
