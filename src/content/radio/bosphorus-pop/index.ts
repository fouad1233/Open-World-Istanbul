import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'bosphorus-pop',
  name: 'Simit FM',
  frequency: '95.8',
  genre: { tr: 'Türkçe pop', en: 'Turkish pop' },
  dj: { tr: 'Pelin Susam', en: 'Pelin Susam' },
  color: '#ff4f8b',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
