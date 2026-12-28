/** Kule FM: beats without words; the rapping is left to the listener. There is no Turkish rap under a free licence. */
import { createStation } from '@kit/music/index.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

export default createStation({
  id: 'rap-kule',
  name: 'Kule FM',
  frequency: '93.6',
  genre: { tr: 'Enstrümantal hip-hop', en: 'Instrumental hip-hop' },
  dj: { tr: 'MC Asansörsüz', en: 'MC Asansörsüz' },
  color: '#ff8a00',
  records,
  sign,
  slogans,
  links,
});
