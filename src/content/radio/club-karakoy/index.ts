/** Bodrum Kat FM: what a Karaköy cellar plays after midnight: synthesizers, disco, house. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'club-karakoy',
  name: 'Bodrum Kat FM',
  frequency: '101.4',
  genre: { tr: 'Elektronik ve disko', en: 'Electronic and disco' },
  dj: { tr: 'Sarp Zilbasan', en: 'Sarp Zilbasan' },
  color: '#7b5cff',
  records,
  sign,
  slogans,
  links,
});
