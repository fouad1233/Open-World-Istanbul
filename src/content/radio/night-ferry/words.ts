/** What the presenter says. The musicians are real: their names and titles are said, jokes are about others. */
import type { LocalText } from '@contracts';

export const slogans: readonly LocalText[] = [
  { tr: 'Gece Vapuru, 89 nokta 9. Acelesi olmayanlara.', en: 'Night Ferry, 89 point 9. For those in no hurry.' },
  { tr: 'Şehir uyudu. Biz çay koyduk. Gece Vapuru.', en: 'The city is asleep. We have put the tea on. Night Ferry.' },
  { tr: 'Işığı kıs, sesi kısma. Gece Vapuru, 89 nokta 9.', en: 'Dim the light, not the sound. Night Ferry, 89 point 9.' },
];

export const links: readonly LocalText[] = [
  { tr: 'Az önce “{title}” çaldı. Karşı kıyıda bir pencere daha söndü.', en: 'That was “{title}”. Another window went dark on the far shore.' },
  { tr: 'Ben Kaptan Nilüfer. Hava açık, deniz çarşaf gibi. Şimdi “{nextTitle}”.', en: 'Captain Nilüfer speaking. Clear skies, a sea like glass. Now, “{nextTitle}”.' },
  { tr: 'Uyuyamayan taksicilere, fırıncılara, nöbetçi eczacılara: “{nextTitle}”.', en: 'For the taxi drivers, the bakers and the chemists on night duty: “{nextTitle}”.' },
  { tr: 'Çayınız soğumadan bir parça daha. Sırada {nextArtist}.', en: 'One more piece before your tea goes cold. Next, {nextArtist}.' },
  { tr: 'Köprünün ışıkları suda titriyor. Biz de biraz. “{nextTitle}”.', en: 'The bridge lights tremble on the water. So do we, a little. “{nextTitle}”.' },
];
