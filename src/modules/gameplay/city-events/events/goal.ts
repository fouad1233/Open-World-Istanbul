/** GOOOL: the whole quarter shouts at once. */
import { matchDay } from '../match.ts';
import { hours, type CityEvent } from '../types.ts';

export default {
  id: 'goal',
  title: { tr: 'Gol!', en: 'Goal!' },
  weight: 2, cooldown: 420, seconds: 20, site: 'walk', distance: [15, 50],
  chance: (s) => (matchDay(s.day) && hours(s, 19.5, 22.5) ? 2 : 0),
  play(stage) {
    stage.ctx.events.emit('ui:toast', { text: { tr: 'GOOOL! Bütün mahalle ayakta.', en: 'GOAL! The whole neighbourhood is on its feet.' }, seconds: 4 });
    // From windows all around, not all at the same instant.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      stage.after(stage.rng.range(0, 0.9), () => stage.sound(i % 2 ? 'ambience.football' : 'ambience.cheer', { right: Math.sin(a) * 22, forward: Math.cos(a) * 22, up: 7, ref: 16 }));
    }
    for (let i = 0; i < 5; i++) stage.person(stage.rng.pick(['fan', 'local-man', 'waiter']), stage.rng.range(-3, 3), stage.rng.range(-1, 1), { turn: stage.rng.range(-1, 1), anim: stage.rng.pick(['dance', 'clap', 'wave']) });
    stage.after(5, () => stage.sound('horn.car', { right: 20, loop: true })?.stop(2));
  },
} satisfies CityEvent;
