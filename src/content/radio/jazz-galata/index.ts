/** Galata Caz: swing, bossa and late saxophones from a stone cellar under the tower. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'jazz-galata',
  name: 'Galata Caz',
  frequency: '106.2',
  genre: { tr: 'Caz', en: 'Jazz' },
  dj: { tr: 'Feridun Kısıkses', en: 'Feridun Kısıkses' },
  color: '#c9a23f',
  records,
  sign,
  slogans,
  links,
});
