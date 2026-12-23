import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'club-karakoy',
  name: 'Bodrum Kat FM',
  frequency: '101.4',
  genre: { tr: 'Tekno ve house', en: 'Techno and house' },
  dj: { tr: 'Sarp Zilbasan', en: 'Sarp Zilbasan' },
  color: '#7b5cff',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
