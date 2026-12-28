/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Radyo Bozkır, 102 nokta 7. Amfi ısındı, yol açıldı.', en: 'Radio Steppe, 102 point 7. The amp is warm, the road is open.' },
  { tr: 'Radyo Bozkır: şehrin ortasında bin dönüm boşluk.', en: 'Radio Steppe: a thousand acres of nothing, right in the city.' },
  { tr: 'Toz bizden, gitar bizden, benzin sizden. 102 nokta 7.', en: 'We bring the dust and the guitars, you bring the petrol. 102 point 7.' },
  { tr: 'Konya Ovası’ndan Arizona’ya hep aynı rüzgâr. Radyo Bozkır.', en: 'The same wind blows from the Konya plain to Arizona. Radio Steppe.' },
];

export const links: readonly LocalText[] = [
  { tr: '“{title}” dinlediniz, çalan {artist}. Amfinin lambaları hâlâ sıcak.', en: 'That was “{title}” by {artist}. The valves are still warm.' },
  { tr: 'Ben Cemşit Abi. Bozkırın ortasında benzin bitti, müzik bitmedi. Sırada “{nextTitle}”.', en: 'Cemşit here. We ran out of petrol in the middle of the steppe, but not out of music. Next, “{nextTitle}”.' },
  { tr: 'Kovboy filmi sandılar, hâlbuki Haymana Ovası. Şimdi {nextArtist} çalıyor.', en: 'They thought it was a cowboy film; it was the Haymana plain. Now playing: {nextArtist}.' },
  { tr: 'Annem “kıs şunu” derdi, kısmadım, radyocu oldum. Geliyor: “{nextTitle}”.', en: 'My mother used to say “turn that down”. I did not, and became a radio man. Here comes “{nextTitle}”.' },
  { tr: 'Köprüden geçerken camı aç, boğaz da duysun. Sırada {nextArtist}.', en: 'Open the window on the bridge and let the strait hear it. Next, {nextArtist}.' },
  { tr: 'Gitarın bir teli koptu, kalanıyla idare ediyoruz; bozkırda herkes öyle yapar. “{nextTitle}”, buyurun.', en: 'A guitar string broke and we make do with the rest; on the steppe everybody does. “{nextTitle}”, enjoy.' },
];
