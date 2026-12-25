/** Sudden rain, and umbrella sellers out of nowhere. */
import { hours, type CityEvent } from '../types.ts';

const CALLS = [
  { tr: 'Şemsiyeee! Şemsiye var!', en: 'Umbrellas! Get your umbrella!' },
  { tr: 'Islanma abla, yüz lira!', en: "Don't get soaked, only a hundred lira!" },
];

export default {
  id: 'downpour',
  title: { tr: 'Ani sağanak', en: 'Sudden downpour' },
  weight: 0.7, cooldown: 1200, seconds: 150, site: 'walk', distance: [20, 60],
  chance: (s) => (hours(s, 8, 21) && (s.weather === 'overcast' || s.weather === 'few-clouds' || s.weather === 'lodos') ? 1 : 0),
  play(stage) {
    const env = stage.ctx.services.tryGet('environment'), before = env?.weather;
    env?.setWeather('rain', 12);
    if (before) stage.undo(() => env!.setWeather(before, 40));
    const sellers = [[-7, 0], [0, 2], [8, -1]].map(([x, z]) => {
      stage.person('local-woman', x! + 0.9, z!, { turn: -1.2, anim: 'listen', hold: 'umbrella' });
      return stage.person('shopkeeper', x!, z!, { anim: 'sell', hold: 'umbrella' });
    });
    stage.every(4, () => stage.rng.pick(sellers)?.say(stage.rng.pick(CALLS), 3), 3);
  },
} satisfies CityEvent;
