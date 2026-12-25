/** Two minutes without power: a generator coughs, neighbours come out with their phones. */
import { hours, type CityEvent } from '../types.ts';

export default {
  id: 'power-cut',
  title: { tr: 'Elektrik kesintisi', en: 'Power cut' },
  weight: 0.35, cooldown: 1800, seconds: 120, site: 'walk', distance: [25, 60],
  chance: (s) => (hours(s, 19, 2) ? 1 : 0),
  play(stage) {
    stage.ctx.events.emit('city:power', { at: stage.at, radius: 180, seconds: 120 });
    stage.ctx.events.emit('ui:toast', { text: { tr: 'Mahallede elektrikler kesildi.', en: 'The power is out in the neighbourhood.' } });
    stage.sound('ambience.generator', { loop: true, forward: 4, volume: 0.7 });
    for (let i = 0; i < 7; i++) {
      const x = stage.rng.range(-6, 6), z = stage.rng.range(-2, 2);
      const neighbour = stage.person(stage.rng.pick(['local-man', 'local-woman', 'elder-man', 'elder-woman', 'child']), x, z, { turn: stage.rng.range(-1.5, 1.5), anim: i % 2 ? 'phone' : 'talk' });
      if (i % 2) stage.light(x, z - 0.4, 1.4, '#cfe0ff', 2.5, 4);
      if (i === 2) stage.every(20, () => neighbour?.say({ tr: 'Yine mi ya? Faturayı biliyorlar ama.', en: 'Again? They know how to send the bill, though.' }, 4), 3);
    }
    stage.undo(() => stage.ctx.events.emit('ui:toast', { text: { tr: 'Elektrik geldi!', en: 'The power is back!' } }));
  },
} satisfies CityEvent;
