import { createStation } from '@kit/music/engine/station-player.ts';

export default createStation({
  id: 'roman-party',
  name: 'Dokuz Sekiz FM',
  frequency: '97.9',
  genre: { tr: 'Roman havası', en: 'Romani wedding music' },
  dj: { tr: 'Takıcı Necati', en: 'Takıcı Necati' },
  color: '#e23b3b',
  worker: () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
});
