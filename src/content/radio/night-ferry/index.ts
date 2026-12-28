/** Gece Vapuru: quiet beats and guitars for the last ferry. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'night-ferry',
  name: 'Gece Vapuru',
  frequency: '89.9',
  genre: { tr: 'Gece müziği', en: 'Late-night music' },
  dj: { tr: 'Kaptan Nilüfer', en: 'Captain Nilüfer' },
  color: '#5aa9e6',
  records,
  sign,
  slogans,
  links,
});
