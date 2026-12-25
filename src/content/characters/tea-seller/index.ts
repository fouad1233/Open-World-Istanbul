import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'tea-seller',
  name: { tr: 'Çaycı', en: 'Tea man' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['young', 30], ['adult', 45], ['elder', 25]]), cold: 0.3 });
    look.top = { style: some(rng, [['vest', 6], ['apron', 3], ['shirt', 1]]), color: rng.pick(['#7a2f30', '#2f3d55', '#3f4a3f', '#4a3a33']), accent: '#8c1d2a' };
    if (look.top.style !== 'vest') look.top.color = '#e6e1d6';
    look.bottom = { style: 'trousers', color: rng.pick(['#23262b', '#3a3c40']) };
    look.beard = some(rng, [['moustache', 6], ['stubble', 3], ['none', 1]]);
    look.shoes.color = '#26211f';
    return look;
  },
  activities: { sell: 6, stand: 2, walk: 2 },
  walkSpeed: 1.35,
  courage: 0.45,
  lines: [
    { tr: 'Çay! Taze çay!', en: 'Tea! Fresh tea!', when: 'sell' },
    { tr: 'Tavşan kanı bunlar!', en: 'Dark red and perfect, these!', when: 'sell' },
    { tr: 'Demli mi olsun, açık mı?', en: 'Strong or light?', when: 'greet' },
    { tr: 'Buyur abi, şekeri yanında.', en: 'Here you go, sugar’s on the side.', when: 'greet' },
    { tr: 'Yanarsın, yavaş!', en: 'You’ll get burnt, slow down!', when: 'bump' },
    { tr: 'Gitti on bardak çay!', en: 'There go ten glasses of tea!', when: 'scared' },
    { tr: 'Sana çay may yok!', en: 'No tea for you!', when: 'angry' },
    { tr: 'Boşları alayım.', en: 'I’ll take the empties.', when: 'idle' },
    { tr: 'Demi yeni attım, on dakikaya olur.', en: 'Just put the pot on, ten minutes.', when: 'idle' },
  ],
  carries: 'tray-teas',
  tags: ['seller'],
} satisfies CharacterArchetype;
