/** Ships answer each other across the water. */
import { hours, type CityEvent } from '../types.ts';

export default {
  id: 'horn-concert',
  title: { tr: 'Vapur düdükleri', en: "Ships' horns" },
  weight: 0.8, cooldown: 900, seconds: 30, site: 'shore', distance: [20, 200],
  chance: (s) => (hours(s, 7, 23) ? (s.weather === 'fog' ? 3 : 0.7) : 0),
  play(stage) {
    let n = 0;
    stage.every(2.1, () => {
      if (n > 9) return;
      stage.sound('horn.ferry', { right: ((n * 7) % 5 - 2) * 90, forward: 90 + ((n * 3) % 4) * 60, loop: true, ref: 140, volume: 0.8 })?.stop(n++ % 3 === 2 ? 3 : 1.4);
    }, 0.3);
    stage.crowd(4, 3, ['local-man', 'tourist', 'child'], ['listen', 'wave'], Math.PI * 0.5);
  },
} satisfies CityEvent;
