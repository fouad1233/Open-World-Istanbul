/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Bodrum Kat, 101 nokta 4. Merdivenden in, sesi takip et.', en: 'Bodrum Kat, 101 point 4. Down the stairs and follow the sound.' },
  { tr: 'Güneş doğdu diyorlar. Biz inanmıyoruz. Bodrum Kat FM.', en: 'They say the sun is up. We do not believe it. Bodrum Kat FM.' },
  { tr: 'Burada pencere yok, saat yok, istek parça hiç yok.', en: 'No windows here, no clocks, and definitely no requests.' },
  { tr: 'Karaköy’ün altı, İstanbul’un nabzı. Bodrum Kat FM.', en: 'Under Karaköy, the pulse of İstanbul. Bodrum Kat FM.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Ben Sarp Zilbasan. Az önce “{title}” çaldı. Kolonun dibindeki arkadaş, iyi misin?', en: 'Sarp Zilbasan here. That was “{title}”. You by the speaker, are you all right?' },
  { tr: 'Kapıdaki abi “isim listede yok” diyor. Radyoda liste yok, gir içeri. Sırada {nextArtist}.', en: 'The doorman says you are not on the list. Radio has no list, come in. Next, {nextArtist}.' },
  { tr: '“{title}” bitti. İstek parça soran olmuş… Kardeşim burası düğün mü?', en: '“{title}” is over. Someone asked for a request… is this a wedding?' },
  { tr: 'Vestiyerden duyuru: 34 numaralı montun cebinde yarım simit unutulmuş. Geliyor: “{nextTitle}”.', en: 'Cloakroom notice: half a simit left in coat number 34. Coming up: “{nextTitle}”.' },
  { tr: 'Üst komşu süpürgeyle yere vuruyor. Tam vuruşa denk getiriyor, helal olsun. Sırada “{nextTitle}”.', en: 'The neighbour upstairs is banging the floor with a broom. Right on the beat, respect. Next, “{nextTitle}”.' },
  { tr: 'Annem aradı, “Oğlum o ses ne?” dedi. Anne, bu “{nextTitle}”.', en: 'Mum called: “Son, what is that noise?” Mum, that is “{nextTitle}”.' },
];
