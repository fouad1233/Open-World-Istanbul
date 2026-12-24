import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'chestnut-seller',
  name: { tr: 'Kestaneci', en: 'Chestnut seller' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['adult', 55], ['elder', 35], ['young', 10]]), cold: 0.9 });
    look.top = { style: some(rng, [['jacket', 6], ['coat', 2], ['vest', 2]]), color: rng.pick(['#4a3a33', '#3d3f3a', '#27324a', '#5a2f30', '#2b3038']) };
    look.bottom = { style: 'trousers', color: rng.pick(['#26282d', '#3a3c40', '#4a463f']) };
    look.hat = { style: some(rng, [['beanie', 5], ['flat-cap', 4], ['cap', 1]]), color: rng.pick(['#2b2d31', '#4c4840', '#5a2f30', '#33415c']) };
    look.beard = some(rng, [['moustache', 5], ['stubble', 3], ['full', 2]]);
    look.shoes.color = '#26211f';
    return look;
  },
  activities: { sell: 8, stand: 2 },
  walkSpeed: 1.05,
  courage: 0.5,
  lines: [
    { tr: 'Kestane kebap, yemesi sevap!', en: 'Roast chestnuts, a blessing to eat!', when: 'sell' },
    { tr: 'Sıcak sıcak kestane!', en: 'Chestnuts, piping hot!', when: 'sell' },
    { tr: 'Yüz gram mı, iki yüz mü?', en: 'A hundred grams or two hundred?', when: 'greet' },
    { tr: 'Bir tane tat, beğenmezsen alma.', en: 'Taste one, no need to buy.', when: 'greet' },
    { tr: 'Mangal sıcak, dikkat!', en: 'The coals are hot, careful!', when: 'bump' },
    { tr: 'Yanıyoruz, kaçın!', en: 'We’re on fire, run!', when: 'scared' },
    { tr: 'Tezgâhıma dokunma!', en: 'Hands off my cart!', when: 'angry' },
    { tr: 'Hava soğudu, iş açılır.', en: 'It’s got cold, business will pick up.', when: 'idle' },
    { tr: 'Bursa kestanesi bu, boru değil.', en: 'These are from Bursa, no joke.', when: 'idle' },
  ],
  tags: ['seller'],
} satisfies CharacterArchetype;
