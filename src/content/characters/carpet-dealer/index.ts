import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'carpet-dealer',
  name: { tr: 'Halıcı', en: 'Carpet dealer' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['adult', 60], ['elder', 40]]), cold: 0.4 });
    look.top = { style: some(rng, [['suit', 4], ['vest', 6]]), color: rng.pick(['#6b2a2c', '#4a3a28', '#2f3a4c', '#5b4a36']) };
    look.bottom = { style: 'trousers', color: rng.pick(['#26282d', '#4a463f']) };
    look.beard = some(rng, [['moustache', 6], ['full', 2], ['none', 2]]);
    look.shoes.color = '#3a2519';
    delete look.hat;
    return look;
  },
  activities: { talk: 4, tea: 4, stand: 2 },
  walkSpeed: 1.1,
  courage: 0.45,
  lines: [
    { tr: 'Hoş geldiniz, elma çayı?', en: 'Welcome, apple tea?', when: 'greet' },
    { tr: 'Bu Hereke, düğümü elle atılmış.', en: 'This is a Hereke, knotted by hand.', when: 'sell' },
    { tr: 'Bugüne özel, sana özel.', en: 'Today only, only for you.', when: 'sell' },
    { tr: 'Halıya ayakkabıyla basma!', en: 'No shoes on the carpet!', when: 'bump' },
    { tr: 'Halıları içeri alın!', en: 'Get the carpets inside!', when: 'scared' },
    { tr: 'O paraya ipliği gelmez!', en: 'That wouldn’t even buy the thread!', when: 'angry' },
    { tr: 'Dedem de bu dükkândaydı.', en: 'My grandfather had this shop, too.', when: 'idle' },
  ],
  tags: ['seller'],
} satisfies CharacterArchetype;
