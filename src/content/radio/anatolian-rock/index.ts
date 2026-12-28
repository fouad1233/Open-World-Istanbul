/** Radyo Bozkır: electric guitars of the steppe, the desert and the beach. Anatolian rock itself is not to be had under a free licence. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'anatolian-rock',
  name: 'Radyo Bozkır',
  frequency: '102.7',
  genre: { tr: 'Bozkır ve çöl gitarları', en: 'Steppe and desert guitars' },
  dj: { tr: 'Cemşit Abi', en: 'Cemşit' },
  color: '#e8892b',
  records,
  sign,
  slogans,
  links,
});
