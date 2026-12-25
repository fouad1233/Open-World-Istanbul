/** Somebody's happy day, over the water. */
import '@contracts/ext/vfx.ts';
import { hours, type CityEvent } from '../types.ts';

export default {
  id: 'fireworks',
  title: { tr: 'Havai fişek', en: 'Fireworks' },
  weight: 0.6, cooldown: 1500, seconds: 45, site: 'shore', distance: [40, 250],
  chance: (s) => (hours(s, 21, 0.5) && s.weather !== 'storm' && s.weather !== 'rain' && s.weather !== 'fog' ? (s.day % 7 >= 4 ? 1.5 : 0.4) : 0),
  play(stage) {
    const [x, , z] = stage.pos(0, 90);
    stage.ctx.services.tryGet('vfx')?.fireworks?.({ x, y: 1, z }, { seconds: 40 });
    stage.every(6, () => stage.sound('ambience.cheer', { volume: 0.5, forward: -4 }), 4);
    stage.crowd(7, 4, ['local-man', 'local-woman', 'tourist', 'child', 'student'], ['selfie', 'clap', 'wave'], Math.PI * 0.6);
  },
} satisfies CityEvent;
