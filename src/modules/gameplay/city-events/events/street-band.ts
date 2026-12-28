/** Three musicians and a small audience on the pavement. */
import { placeMusic } from '@kit/music/index.ts';
import { fair, hours, type CityEvent } from '../types.ts';

export default {
  id: 'street-band',
  title: { tr: 'Sokak müzisyenleri', en: 'Street band' },
  weight: 1.5, cooldown: 500, seconds: 120, site: 'walk', distance: [40, 90],
  chance: (s) => (fair(s) && hours(s, 11, 23) ? (s.district === 'beyoglu' || s.district === 'kadikoy' ? 3 : 0.7) : 0),
  play(stage) {
    stage.person('musician', -1.1, 0.6, { anim: 'play-saz', hold: 'saz' });
    stage.person('musician', 0.1, 1, { anim: 'clap', hold: 'darbuka' });
    stage.person('musician', 1.2, 0.6, { anim: 'play-saz', hold: 'saz' });
    stage.crowd(8, 3.4, ['local-man', 'local-woman', 'student', 'tourist', 'elder-woman'], ['clap', 'listen', 'listen', 'selfie']);
    const audio = stage.ctx.services.tryGet('audio');
    if (audio) stage.sound(placeMusic(audio, 'street-band'), { loop: true, volume: 0.4, ref: 10 });
  },
} satisfies CityEvent;
