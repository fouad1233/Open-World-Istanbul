import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'anatolian-rock',
  name: 'Radyo Bozkır',
  frequency: '102.7',
  genre: { tr: 'Anadolu rock', en: 'Anatolian rock' },
  dj: { tr: 'Cemşit Abi', en: 'Cemşit' },
  color: '#e8892b',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
