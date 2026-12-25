/** A series being shot in the street: camera, lamps, two actors and a director who is never happy. */
import { camera, filmLamp, reflector } from '../props.ts';
import { fair, hours, type CityEvent } from '../types.ts';

const LINES = [
  { tr: 'Kestik! Bir daha alıyoruz.', en: 'Cut! One more take.' },
  { tr: 'Arkadan geçmeyelim lütfen!', en: 'Nobody walks behind, please!' },
  { tr: 'Işık gidiyor, hadi!', en: 'We are losing the light, come on!' },
];

export default {
  id: 'film-set',
  title: { tr: 'Dizi çekimi', en: 'Film set' },
  weight: 0.8, cooldown: 900, seconds: 150, site: 'walk', distance: [45, 100],
  chance: (s) => (fair(s) && hours(s, 8, 22) ? 1 : 0),
  play(stage) {
    stage.thing('camera', camera, 0, -2.4, Math.PI);
    for (const x of [-2.6, 2.6]) {
      stage.thing('film-lamp', filmLamp, x, -1.6, Math.PI + x * 0.2);
      stage.light(x, -1.4, 2.5, '#fff1d6', 16, 12);
    }
    stage.thing('reflector', reflector, -2.2, 0.6, -Math.PI / 2);
    stage.person('local-man', -0.6, 0.8, { turn: 0.9, anim: 'talk' });
    stage.person('local-woman', 0.7, 0.8, { turn: -0.9, anim: 'listen' });
    stage.person('worker', -0.7, -2.7, { anim: 'idle' });
    const director = stage.person('businessman', 1.1, -2.6, { anim: 'talk' });
    stage.crowd(5, 5, ['local-man', 'elder-woman', 'student'], ['listen', 'selfie'], Math.PI * 0.9);
    stage.every(14, () => director?.say(stage.rng.pick(LINES), 4), 4);
  },
} satisfies CityEvent;
