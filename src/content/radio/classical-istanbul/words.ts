/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Radyo Dersaadet, 88 nokta 2. Acelesi olan başka kapıya.', en: 'Radio Dersaadet, 88 point 2. Those in a hurry, try next door.' },
  { tr: 'Usul ile, edep ile. Radyo Dersaadet.', en: 'With measure and with manners. Radio Dersaadet.' },
  { tr: 'Mehtap bizden, sandal sizden. 88 nokta 2.', en: 'We provide the moonlight, you bring the boat. 88 point 2.' },
  { tr: 'Radyo Dersaadet: bir uvertür, bir nefes, bir de çay.', en: 'Radio Dersaadet: an overture, a breath, and a tea.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Efendim, “{title}” dinlediniz. Dinlerken konuşmayanlara ayrıca teşekkür ederiz.', en: 'You have been listening to “{title}”. Special thanks to those who did not talk.' },
  { tr: 'Ben Nezih. Liszt 1847’de İstanbul’a gelip Sultan Abdülmecid’e çalmıştı; biz köprü trafiğine çalıyoruz. “{nextTitle}”.', en: 'Nezih speaking. In 1847 Liszt came to İstanbul and played for Sultan Abdülmecid; we play for the traffic on the bridge. “{nextTitle}”.' },
  { tr: 'Bir hanımefendi aramış, “Hızlandıramaz mısınız?” buyurmuş. Hanımefendi, orkestra vapur değildir. “{nextTitle}”.', en: 'A lady rang to ask if we could speed up. Madam, an orchestra is not a ferry. “{nextTitle}”.' },
  { tr: 'Stüdyo kedisi piyanonun üzerinde uyuyakalmış; usulca kaldırıyoruz. Arkasından “{nextTitle}”.', en: 'The studio cat fell asleep on the piano; we are lifting it gently. Then, “{nextTitle}”.' },
  { tr: 'Korna çalmayınız efendim, kemanlar şaşırıyor. Sırada “{nextTitle}”.', en: 'Kindly do not sound your horn, sir, you are confusing the violins. Next, “{nextTitle}”.' },
  { tr: 'Dedem “iyi musiki çayı soğutur” derdi. Bardağınızı kontrol ediniz. “{nextTitle}”.', en: 'My grandfather said good music lets your tea go cold. Please check your glass. “{nextTitle}”.' },
];

export const nightLinks: readonly LocalText[] = [
  { tr: 'Taş Plak Saati’ndesiniz. “{title}” yüz yıllık bir plaktandı; cızırtısı bizden değil, zamandan.', en: 'This is the Shellac Hour. “{title}” came from a record a hundred years old; the crackle is not ours, it is time itself.' },
  { tr: 'Gece yarısı gramofonun kolunu çeviriyorum, komşular kusura bakmasın. “{nextTitle}”.', en: 'At midnight I am cranking the gramophone, may the neighbours forgive me. “{nextTitle}”.' },
  { tr: 'Taş Plak Saati: bir asır önce gurbette doldurulmuş bir plak, bu gece memleketinde. “{nextTitle}”.', en: 'The Shellac Hour: a record made far from home a century ago, back home tonight. “{nextTitle}”.' },
];
