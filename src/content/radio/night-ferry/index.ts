import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'night-ferry',
  name: 'Gece Vapuru',
  frequency: '89.9',
  genre: { tr: 'Gece müziği', en: 'Late-night music' },
  dj: { tr: 'Kaptan Nilüfer', en: 'Captain Nilüfer' },
  color: '#5aa9e6',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
