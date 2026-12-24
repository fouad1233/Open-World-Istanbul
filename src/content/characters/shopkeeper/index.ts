import type { CharacterArchetype } from '@contracts';
import { citizen, lightColor, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'shopkeeper',
  name: { tr: 'Esnaf', en: 'Shopkeeper' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.82) ? 'male' : 'female', age: some(rng, [['adult', 65], ['elder', 25], ['young', 10]]), cold: 0.4 });
    look.top = { style: some(rng, [['vest', 4], ['shirt', 4], ['sweater', 2]]), color: rng.pick(['#5a2f30', '#34435e', '#4c4a45', '#3d4a3f', '#6b6257']) };
    if (look.top.style === 'shirt') look.top.color = lightColor(rng);
    if (look.bottom.style !== 'long-skirt') look.bottom = { style: 'trousers', color: rng.pick(['#23262b', '#3a3c40', '#4a463f', '#2b3446']) };
    delete look.hat;
    if (look.sex === 'male') look.beard = some(rng, [['moustache', 4], ['none', 3], ['stubble', 3]]);
    return look;
  },
  activities: { stand: 5, tea: 3, talk: 3 },
  walkSpeed: 1.15,
  courage: 0.65,
  lines: [
    { tr: 'Buyurun, hoş geldiniz.', en: 'Come in, welcome.', when: 'greet' },
    { tr: 'Bakmak bedava, buyurun!', en: 'Looking is free, come in!', when: 'greet' },
    { tr: 'Siftah senden, bereket Allah’tan.', en: 'First sale from you, blessing from God.', when: 'sell' },
    { tr: 'Sana özel fiyat yaparız.', en: 'We’ll do you a special price.', when: 'sell' },
    { tr: 'Son iki tane kaldı!', en: 'Only two left!', when: 'sell' },
    { tr: 'Vitrine dikkat!', en: 'Mind the window!', when: 'bump' },
    { tr: 'İndirin kepengi, çabuk!', en: 'Shutters down, quick!', when: 'scared' },
    { tr: 'Dükkânımın önünde olmaz!', en: 'Not in front of my shop!', when: 'angry' },
    { tr: 'Kira yine zamlandı.', en: 'Rent’s gone up again.', when: 'idle' },
    { tr: 'Çırak nerede kaldı?', en: 'Where’s that apprentice got to?', when: 'idle' },
  ],
  tags: ['seller', 'shopkeeper'],
} satisfies CharacterArchetype;
