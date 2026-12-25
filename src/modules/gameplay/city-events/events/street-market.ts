/** Once a week the street turns into a market: stalls, sellers, bargaining. */
import { stall } from '../props.ts';
import { hours, type CityEvent } from '../types.ts';

const GOODS = [['#c23a2a', ['#d8281c', '#e86a1f', '#d8281c']], ['#2e7d46', ['#3f8f2e', '#6aa832', '#e8d02a']], ['#1f5f99', ['#6b2a78', '#e86a1f', '#e8d02a']]] as const;
const CALLS = [
  { tr: 'Gel abla gel, domates bal gibi!', en: 'Come on, sister, tomatoes sweet as honey!' },
  { tr: 'Kalmadı, bitiyor! Akşam fiyatı!', en: 'Almost gone! Evening prices!' },
  { tr: 'Seçmece bunlar, seçmece!', en: 'Pick your own, pick your own!' },
];

export default {
  id: 'street-market',
  title: { tr: 'Semt pazarı', en: 'Street market' },
  weight: 3, cooldown: 900, seconds: 300, site: 'walk', distance: [50, 110],
  chance: (s) => (s.day % 7 === 1 && s.weather !== 'storm' && hours(s, 9, 19) ? 3 : 0),
  play(stage) {
    const sellers: Array<ReturnType<typeof stage.person>> = [];
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 2.6, [cloth, fruit] = GOODS[i % GOODS.length]!;
      stage.thing(`stall-${i % GOODS.length}`, (b) => stall(b, cloth, fruit), x, 0.4);
      sellers.push(stage.person('shopkeeper', x, 1.35, { anim: i % 2 ? 'sell' : 'talk' }));
      if (i % 2 === 0) stage.person(stage.rng.pick(['local-woman', 'elder-woman', 'elder-man']), x + 0.4, -0.75, { anim: 'listen', hold: 'shopping-bag' });
    }
    stage.sound('people.market', { loop: true, ref: 10 });
    stage.every(3.5, () => stage.rng.pick(sellers)?.say(stage.rng.pick(CALLS), 3), 1);
  },
} satisfies CityEvent;
