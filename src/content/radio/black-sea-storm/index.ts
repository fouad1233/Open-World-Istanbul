/** Fırtına FM: from Trabzon out to sea. One song of the Black Sea, and the fiddles and pipes of other rainy coasts, the relatives of kemençe and tulum; a klezmer tune stands for Odessa. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'black-sea-storm',
  name: 'Fırtına FM',
  frequency: '104.6',
  genre: { tr: 'Karadeniz ve kuzey denizleri', en: 'Black Sea and northern seas' },
  dj: { tr: 'Kaptan Temel', en: 'Captain Temel' },
  color: '#1f8f8f',
  records,
  sign,
  slogans,
  links,
});
