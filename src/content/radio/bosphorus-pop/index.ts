/** Simit FM: light pop for the coast road, most of it without words. There is no Turkish pop under a free licence. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'bosphorus-pop',
  name: 'Simit FM',
  frequency: '95.8',
  genre: { tr: 'Neşeli pop', en: 'Cheerful pop' },
  dj: { tr: 'Pelin Susam', en: 'Pelin Susam' },
  color: '#ff4f8b',
  records,
  sign,
  slogans,
  links,
});
