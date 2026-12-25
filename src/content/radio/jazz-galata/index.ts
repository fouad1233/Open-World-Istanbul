import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'jazz-galata',
  name: 'Galata Caz',
  frequency: '106.2',
  genre: { tr: 'Caz', en: 'Jazz' },
  dj: { tr: 'Feridun Kısıkses', en: 'Feridun Kısıkses' },
  color: '#c9a23f',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
