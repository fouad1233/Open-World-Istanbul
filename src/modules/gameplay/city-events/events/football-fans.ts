/** Supporters on their way to the match: songs, claps, red smoke. */
import { matchDay } from '../match.ts';
import { hours, type CityEvent } from '../types.ts';

export default {
  id: 'football-fans',
  title: { tr: 'Taraftarlar', en: 'Football fans' },
  weight: 1.6, cooldown: 700, seconds: 80, site: 'walk', distance: [40, 100],
  chance: (s) => (matchDay(s.day) && hours(s, 16, 23.5) ? 2 : 0),
  play(stage) {
    for (let i = 0; i < 14; i++) stage.person(i % 4 ? 'fan' : 'student', stage.rng.range(-3.5, 3.5), stage.rng.range(-2, 1.5), { turn: stage.rng.range(-0.6, 0.6), anim: stage.rng.pick(['clap', 'dance', 'wave', 'clap']), hold: i % 5 === 0 ? 'flag' : undefined });
    stage.sound('ambience.fans', { loop: true, ref: 18 });
    for (const x of [-2.6, 2.8]) {
      stage.light(x, 0, 2.2, '#ff2a1a', 14, 14);
      stage.every(0.35, () => { stage.burst('fire', x, 0, 2.3, '#ff3a20', 0.4); stage.burst('smoke', x, 0, 2.6, '#d8402c', 0.7); });
    }
  },
} satisfies CityEvent;
