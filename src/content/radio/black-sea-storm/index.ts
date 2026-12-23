import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'black-sea-storm',
  name: 'Fırtına FM',
  frequency: '104.6',
  genre: { tr: 'Karadeniz', en: 'Black Sea' },
  dj: { tr: 'Kaptan Temel', en: 'Captain Temel' },
  color: '#1f8f8f',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
