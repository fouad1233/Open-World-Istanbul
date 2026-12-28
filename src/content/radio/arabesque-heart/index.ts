/** Radyo Efkâr: violins and folk songs for people with a sorrow. It used to be an arabesk station; there is no arabesk under a free licence, and the presenter says so in his way. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'arabesque-heart',
  name: 'Radyo Efkâr',
  frequency: '91.4',
  genre: { tr: 'Efkârlı kemanlar ve türküler', en: 'Sad violins and songs' },
  dj: { tr: 'Efkârlı Cevat', en: 'Cevat the Gloomy' },
  color: '#9c2a4b',
  records,
  sign,
  slogans,
  links,
});
