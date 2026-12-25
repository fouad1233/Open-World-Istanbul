import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'folk-road',
  name: 'Radyo Çeşme',
  frequency: '98.3',
  genre: { tr: 'Türkü', en: 'Turkish folk' },
  dj: { tr: 'Sazcı Hıdır Emmi', en: 'Uncle Hıdır' },
  color: '#6f9440',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
