import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'waiter',
  name: { tr: 'Garson', en: 'Waiter' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.8) ? 'male' : 'female', age: some(rng, [['young', 70], ['adult', 30]]), cold: 0.2 });
    look.top = rng.chance(0.6) ? { style: 'apron', color: '#f0ede6', accent: rng.pick(['#1e1f24', '#5a1f26', '#2b2f36']) } : { style: 'vest', color: '#1e1f24' };
    look.bottom = { style: 'trousers', color: '#1a1b1f' };
    look.shoes.color = '#17171a';
    if (look.sex === 'female') look.hair.style = some(rng, [['bun', 5], ['ponytail', 5]]);
    look.beard = look.sex === 'male' ? some(rng, [['none', 5], ['stubble', 4], ['moustache', 1]]) : 'none';
    delete look.hat;
    return look;
  },
  activities: { stand: 6, talk: 1 },
  walkSpeed: 1.5,
  courage: 0.4,
  lines: [
    { tr: 'Hoş geldiniz, kaç kişisiniz?', en: 'Welcome, how many are you?', when: 'greet' },
    { tr: 'Buyurun efendim, ne alırdınız?', en: 'Yes, what can I get you?', when: 'greet' },
    { tr: 'Cam kenarı boşaldı, buyurun.', en: 'A window table’s just come free, this way.', when: 'sell' },
    { tr: 'Günün çorbası mercimek.', en: 'Soup of the day is lentil.', when: 'sell' },
    { tr: 'Aman, tepsi elimde!', en: 'Careful, I’ve got a tray!', when: 'bump' },
    { tr: 'Herkes masanın altına!', en: 'Everybody under the tables!', when: 'scared' },
    { tr: 'Hesabı ödemeden nereye?', en: 'Where are you off to without paying?', when: 'angry' },
    { tr: 'Üç numaraya iki çay!', en: 'Two teas for table three!', when: 'idle' },
    { tr: 'Ayaklarıma kara sular indi.', en: 'My feet are killing me.', when: 'idle' },
  ],
  tags: ['worker'],
} satisfies CharacterArchetype;
