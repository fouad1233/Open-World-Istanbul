import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'classical-istanbul',
  name: 'Radyo Dersaadet',
  frequency: '88.2',
  genre: { tr: 'Klasik Türk musikisi', en: 'Turkish art music' },
  dj: { tr: 'Nezih Bey', en: 'Mr Nezih' },
  color: '#c9a13b',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
