import type { CharacterArchetype } from '@contracts';
import { citizen, quietColor, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'fisherman',
  name: { tr: 'Balıkçı', en: 'Angler' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.94) ? 'male' : 'female', age: some(rng, [['adult', 55], ['elder', 35], ['young', 10]]), cold: 0.6 });
    look.top = { style: some(rng, [['jacket', 6], ['sweater', 2], ['vest', 2]]), color: rng.pick(['#4c5540', '#3d4a3f', '#27324a', '#5b5348', '#2b3038']) };
    look.bottom = { style: some(rng, [['trousers', 5], ['jeans', 5]]), color: rng.pick(['#3a3c40', '#4a463f', '#2c3a52']) };
    if (look.hair.style !== 'headscarf') look.hat = { style: some(rng, [['beanie', 4], ['cap', 4], ['flat-cap', 2], ['sun-hat', 1]]), color: quietColor(rng) };
    if (look.sex === 'male') look.beard = some(rng, [['full', 3], ['moustache', 4], ['stubble', 3]]);
    look.shoes.color = '#33302c';
    return look;
  },
  activities: { fish: 9, tea: 1 },
  walkSpeed: 1.05,
  courage: 0.5,
  lines: [
    { tr: 'Rastgele!', en: 'Tight lines!', when: 'greet' },
    { tr: 'Gel bakalım, oltan var mı?', en: 'Come on over, got a rod?', when: 'greet' },
    { tr: 'Yavaş, misina dolanacak!', en: 'Easy, you’ll tangle the line!', when: 'bump' },
    { tr: 'Kovayı devirme kardeşim!', en: 'Don’t kick my bucket over, brother!', when: 'bump' },
    { tr: 'Atlayın denize!', en: 'Into the water!', when: 'scared' },
    { tr: 'Balığı kaçırttın bana!', en: 'You’ve scared my fish away!', when: 'angry' },
    { tr: 'İstavrit akıyor bugün, akıyor.', en: 'The horse mackerel are running today.', when: 'idle' },
    { tr: 'Lüfer nerede eski lüfer…', en: 'Bluefish aren’t what they used to be…', when: 'idle' },
    { tr: 'Dün şu kadarını tuttum, vallahi.', en: 'Caught one this big yesterday, I swear.', when: 'idle' },
  ],
  tags: ['angler'],
} satisfies CharacterArchetype;
