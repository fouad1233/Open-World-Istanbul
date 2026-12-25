/** A tourist with a map the wrong way round. */
import { hours, type CityEvent } from '../types.ts';

const LINES = [
  { tr: 'Pardon… Ayasofya ne tarafta acaba?', en: 'Excuse me… which way is Hagia Sophia?' },
  { tr: 'Bu haritaya göre denizin içindeyim.', en: 'According to this map I am in the sea.' },
  { tr: 'Herkes "düz git" diyor. Hangi düz?', en: 'Everyone says "straight on". Which straight?' },
];

export default {
  id: 'lost-tourist',
  title: { tr: 'Kaybolmuş turist', en: 'Lost tourist' },
  weight: 1.4, cooldown: 500, seconds: 90, site: 'walk', distance: [30, 70],
  chance: (s) => (hours(s, 9, 22) ? 1 : 0),
  play(stage) {
    const tourist = stage.person('tourist', 0, 0, { anim: 'phone', hold: 'magazine-map' });
    stage.person('elder-man', 0.9, -0.3, { turn: -1.3, anim: 'talk' });
    let i = 0;
    stage.every(8, () => tourist?.say(LINES[i++ % LINES.length]!, 5), 2);
  },
} satisfies CityEvent;
