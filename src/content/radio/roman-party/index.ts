/** Dokuz Sekiz FM: a wedding that never ends. Clarinet, violin, accordion and davul from Thrace, the Balkans and the klezmer bands. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'roman-party',
  name: 'Dokuz Sekiz FM',
  frequency: '97.9',
  genre: { tr: 'Roman havası ve Balkan', en: 'Romani and Balkan party music' },
  dj: { tr: 'Takıcı Necati', en: 'Takıcı Necati' },
  color: '#e23b3b',
  records,
  sign,
  slogans,
  links,
});
