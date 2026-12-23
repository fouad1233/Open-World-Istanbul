import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'arabesque-heart',
  name: 'Radyo Efkâr',
  frequency: '91.4',
  genre: { tr: 'Arabesk', en: 'Arabesque' },
  dj: { tr: 'Efkârlı Cevat', en: 'Cevat the Gloomy' },
  color: '#9c2a4b',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
