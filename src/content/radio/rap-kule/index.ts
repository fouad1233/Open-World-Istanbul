import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'rap-kule',
  name: 'Kule FM',
  frequency: '93.6',
  genre: { tr: 'Türkçe rap', en: 'Turkish hip-hop' },
  dj: { tr: 'MC Asansörsüz', en: 'MC Asansörsüz' },
  color: '#ff8a00',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
