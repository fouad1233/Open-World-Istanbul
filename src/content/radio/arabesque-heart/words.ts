/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Radyo Efkâr, 91 nokta 4. Derdin varsa sesini aç.', en: 'Radio Gloom, 91 point 4. If you have a sorrow, turn it up.' },
  { tr: 'Mendil bizden, gözyaşı sizden. Radyo Efkâr.', en: 'We bring the tissues, you bring the tears. Radio Gloom.' },
  { tr: 'Mutlu musun? Yanlış frekans. 91 nokta 4.', en: 'Are you happy? Wrong frequency. 91 point 4.' },
  { tr: 'Radyo Efkâr: yağmur yağmasa da silecek çalışır.', en: 'Radio Gloom: the wipers run even when it is dry.' },
];

export const links: readonly LocalText[] = [
  { tr: '“{title}” bitti. Ben de iki dakika dışarı çıkıp geldim, gözüme bir şey kaçmış.', en: '“{title}” is over. I stepped out for two minutes. Something got in my eye.' },
  { tr: 'Ben Efkârlı Cevat. Arabesk çalıyorduk, bana fazla geldi; kemanla, türküyle devam ediyoruz. Sırada “{nextTitle}”.', en: 'Cevat the Gloomy here. We used to play arabesk, but it was too much for me; we carry on with violins and folk songs. Next, “{nextTitle}”.' },
  { tr: 'Telefonda bir dinleyicimiz: “Abi neşeli bir şey çal.” Kapattım. Geliyor: “{nextTitle}”.', en: 'A listener rang: “Play something cheerful.” I hung up. Here comes “{nextTitle}”.' },
  { tr: 'Bu parçayı, üç yıldır mesajıma bakmayan birine armağan ediyorum. “{nextTitle}”.', en: 'This one goes to someone who has not read my message in three years. “{nextTitle}”.' },
  { tr: 'Köprü trafiği kırk dakika. Ağlamak için gayet yeterli. Sırada {nextArtist}.', en: 'Forty minutes on the bridge. Plenty of time to cry. Next, {nextArtist}.' },
  { tr: 'Doktor “tuzu kes” dedi, gözyaşında da tuz varmış. Kesemiyorum. Buyurun, “{nextTitle}”.', en: 'The doctor said cut down on salt. Tears are salty. I cannot. Here is “{nextTitle}”.' },
];
