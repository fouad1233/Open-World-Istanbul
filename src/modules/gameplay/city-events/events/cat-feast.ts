/** The fishmonger throws out the day's trimmings and every cat of the quarter knows. */
import '@contracts/ext/animals.ts';
import { hours, type CityEvent } from '../types.ts';

export default {
  id: 'cat-feast',
  title: { tr: 'Balıkçının kedileri', en: "The fishmonger's cats" },
  weight: 1.2, cooldown: 500, seconds: 90, site: 'walk', distance: [30, 70],
  chance: (s) => (s.weather !== 'storm' && hours(s, 16, 20) ? 1.5 : 0),
  play(stage) {
    const animals = stage.ctx.services.tryGet('animals');
    stage.person('fishmonger', 0, 1.2, { anim: 'sell', hold: 'fish' });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, cat = animals?.spawn('cat', stage.pos(Math.sin(a) * stage.rng.range(0.7, 2.6), Math.cos(a) * stage.rng.range(0.7, 2) - 0.6), { seed: stage.rng.int(0, 9999), persistent: true });
      if (cat) stage.undo(() => animals!.despawn(cat));
    }
    stage.every(7, () => {
      animals?.feed(stage.pos(stage.rng.range(-0.8, 0.8), -0.4), 'fish');
      stage.sound('animal.cat', { right: stage.rng.range(-2, 2) });
    }, 0.5);
  },
} satisfies CityEvent;
