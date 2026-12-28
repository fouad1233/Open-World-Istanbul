/** Radyo Çeşme: old songs of Ankara, Kars, Elazığ and the Aegean, sung and played on saz, oud, violin and davul. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'folk-road',
  name: 'Radyo Çeşme',
  frequency: '98.3',
  genre: { tr: 'Türkü', en: 'Turkish folk songs' },
  dj: { tr: 'Sazcı Hıdır Emmi', en: 'Uncle Hıdır' },
  color: '#6f9440',
  records,
  sign,
  slogans,
  links,
});
