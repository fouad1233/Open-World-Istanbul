/** Radyo Dersaadet: an old song of Üsküdar and the romantic orchestra that looked to the East. From eleven at night until one, the Shellac Hour: Turkish records of 1916 to 1919. */
import { createStation } from '@kit/music/index.ts';
import { night, records, sign } from './records.ts';
import { links, nightLinks, slogans } from './words.ts';

export default createStation({
  id: 'classical-istanbul',
  name: 'Radyo Dersaadet',
  frequency: '88.2',
  genre: { tr: 'Saraydan konser salonuna klasik müzik', en: 'Classical music, from palace to concert hall' },
  dj: { tr: 'Nezih Bey', en: 'Mr Nezih' },
  color: '#c9a13b',
  records,
  sign,
  slogans,
  links,
  special: { from: 23, to: 1, records: night, links: nightLinks },
});
