import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'gardener',
  name: { tr: 'Bahçıvan', en: 'Gardener' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.7) ? 'male' : 'female', age: some(rng, [['adult', 65], ['elder', 35]]), cold: 0.3 });
    look.top = { style: some(rng, [['apron', 6], ['uniform', 4]]), color: rng.pick(['#7d8a5e', '#b9b3a4', '#8a7a5a']), accent: rng.pick(['#3f5a34', '#4c5540']) };
    if (look.top.style === 'uniform') look.top.accent = '#c8d02a';
    if (look.bottom.style !== 'shalwar') look.bottom = { style: 'trousers', color: rng.pick(['#4a463f', '#3e4438', '#5e5647']) };
    if (look.hair.style !== 'headscarf') look.hat = { style: some(rng, [['sun-hat', 6], ['cap', 4]]), color: rng.pick(['#d9c79c', '#b99a62', '#4c5540']) };
    look.shoes.color = '#4a3a2f';
    return look;
  },
  activities: { stand: 5, walk: 3, tea: 2 },
  walkSpeed: 1.05,
  courage: 0.4,
  lines: [
    { tr: 'Hoş geldin, laleler tam zamanında.', en: 'Welcome, the tulips are just right.', when: 'greet' },
    { tr: 'Kolay gelsin de, geç.', en: 'Wish me luck and pass along.', when: 'greet' },
    { tr: 'Çiçeklere basma!', en: 'Don’t tread on the flowers!', when: 'bump' },
    { tr: 'Eyvah, seranın camları!', en: 'Oh no, the greenhouse!', when: 'scared' },
    { tr: 'O dalı niye kırdın?', en: 'What did you break that branch for?', when: 'angry' },
    { tr: 'Erguvanlar bu yıl erken açtı.', en: 'The Judas trees are early this year.', when: 'idle' },
    { tr: 'Çim su ister, sabır ister.', en: 'A lawn wants water, and patience.', when: 'idle' },
  ],
  tags: ['worker'],
} satisfies CharacterArchetype;
