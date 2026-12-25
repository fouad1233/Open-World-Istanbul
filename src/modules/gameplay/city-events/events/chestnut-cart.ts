/** Snow, a red cart and the smell of roasting chestnuts. */
import { chestnutCart } from '../props.ts';
import { hours, type CityEvent } from '../types.ts';

export default {
  id: 'chestnut-cart',
  title: { tr: 'Kestaneci', en: 'Chestnut cart' },
  weight: 2, cooldown: 400, seconds: 180, site: 'walk', distance: [35, 80],
  chance: (s) => (hours(s, 11, 23) ? (s.weather === 'snow' || s.snow > 0.1 ? 3 : 0) : 0),
  play(stage) {
    stage.thing('chestnut-cart', chestnutCart, 0, 0);
    const seller = stage.person('chestnut-seller', 0, 0.85, { anim: 'sell' });
    stage.person('local-woman', -0.4, -0.95, { anim: 'listen' });
    stage.person('child', 0.45, -0.85, { anim: 'idle' });
    stage.light(0, 0, 1.6, '#ffb060', 7, 6);
    stage.every(0.5, () => stage.burst('smoke', 0.48, -0.18, 1.5, '#cfcfcf', 0.25));
    stage.every(9, () => seller?.say({ tr: 'Kestane kebaap, sıcak sıcak!', en: 'Roast chestnuts, hot and fresh!' }, 3), 3);
  },
} satisfies CityEvent;
