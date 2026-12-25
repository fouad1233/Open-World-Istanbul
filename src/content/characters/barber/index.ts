import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'barber',
  name: { tr: 'Berber', en: 'Barber' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['young', 40], ['adult', 50], ['elder', 10]]), cold: 0 });
    look.top = { style: some(rng, [['shirt', 5], ['apron', 5]]), color: rng.pick(['#f0ede6', '#1f2329']), accent: '#23262b' };
    look.bottom = { style: 'trousers', color: '#1f2126' };
    // His own hair and beard are the shop window.
    look.hair.style = 'short';
    look.beard = some(rng, [['full', 6], ['moustache', 3], ['stubble', 1]]);
    look.shoes.color = '#1b1614';
    delete look.hat;
    return look;
  },
  activities: { stand: 2, talk: 1 },
  walkSpeed: 1.15,
  courage: 0.5,
  lines: [
    { tr: 'Sıhhatler olsun!', en: 'Enjoy the new haircut!', when: 'greet' },
    { tr: 'Saç mı, sakal mı abi?', en: 'Hair or beard, sir?', when: 'greet' },
    { tr: 'Elimde ustura var, yavaş!', en: 'I’ve got a razor in my hand, easy!', when: 'bump' },
    { tr: 'Aman, camdan uzak durun!', en: 'Get away from the window!', when: 'scared' },
    { tr: 'Çık dükkânımdan!', en: 'Get out of my shop!', when: 'angry' },
    { tr: 'Yanlardan kısa, üstten az alalım.', en: 'Short on the sides, a little off the top.', when: 'idle' },
  ],
  tags: ['worker'],
} satisfies CharacterArchetype;
