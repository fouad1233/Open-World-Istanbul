/** Two teams, one street, a lot of snow. */
import { hours, type CityEvent } from '../types.ts';

export default {
  id: 'snowball-fight',
  title: { tr: 'Kartopu savaşı', en: 'Snowball fight' },
  weight: 2.5, cooldown: 400, seconds: 100, site: 'walk', distance: [30, 80],
  chance: (s) => (s.snow > 0.3 && hours(s, 9, 22) ? 2 : 0),
  play(stage) {
    const team = (side: -1 | 1) => [-1.6, 0, 1.6].map((z, i) => stage.person(i === 1 ? 'student' : 'child', side * 4, z, { turn: side * 1.55, anim: 'throw' }));
    const players = [...team(-1), ...team(1)];
    stage.every(0.8, () => {
      const thrower = stage.rng.pick(players), side = stage.rng.chance(0.5) ? 4 : -4;
      thrower?.command({ type: 'animate', animation: 'throw', seconds: 30 });
      stage.burst('splash', side, stage.rng.range(-2, 2), stage.rng.range(0.6, 1.6), '#ffffff', 0.5);
      if (stage.rng.chance(0.25)) stage.sound('ambience.children', { right: side });
    }, 0.4);
  },
} satisfies CityEvent;
