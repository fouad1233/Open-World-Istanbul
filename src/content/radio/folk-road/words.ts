/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Radyo Çeşme, 98 nokta 3. Suyu soğuk, sazı sıcak.', en: 'Radio Fountain, 98 point 3. Cold water, warm saz.' },
  { tr: 'Yol uzun, türkü bol. Radyo Çeşme.', en: 'The road is long, the songs are many. Radio Fountain.' },
  { tr: 'Gurbette kulağın, köyde yüreğin. 98 nokta 3.', en: 'Your ear abroad, your heart in the village. 98 point 3.' },
  { tr: 'Üç tel, bin söz. Radyo Çeşme.', en: 'Three strings, a thousand words. Radio Fountain.' },
];

export const links: readonly LocalText[] = [
  { tr: '“{title}” dinlediniz. Çalan ellere, söyleyen dillere sağlık.', en: 'That was “{title}”. Bless the hands that played and the voices that sang.' },
  { tr: 'Ben Hıdır Emmi. Tezeneyi ararken koltuğun altında 1998 yılını buldum. Sırada “{nextTitle}”.', en: 'Uncle Hıdır here. Looking for my plectrum, I found 1998 under the sofa. Next, “{nextTitle}”.' },
  { tr: 'Yeğenim “emmi bunun elektronik hâli yok mu” dedi. Var yeğenim: prizi çek, saz yine çalıyor. “{nextTitle}”!', en: 'My nephew asked for an electronic version. Pull the plug, nephew: the saz still plays. “{nextTitle}”!' },
  { tr: 'Halay başı mendili unutmuş, peçeteyle idare ediyor. Geliyor: “{nextTitle}”.', en: 'The leader of the line forgot his handkerchief and is waving a napkin. Here is “{nextTitle}”.' },
  { tr: 'Metrobüste halay çekilmez diyenler denemedi. Buyurun, “{nextTitle}”.', en: 'Those who say you cannot line-dance on the Metrobus never tried. Here you are: “{nextTitle}”.' },
  { tr: 'Türkü pasaport sormaz: bu ekip okyanusun öbür yakasında kurulmuş, gönlü bizim köyde. “{nextTitle}”.', en: 'A folk song asks for no passport: this group was formed across the ocean, and its heart is in our village. “{nextTitle}”.' },
];
