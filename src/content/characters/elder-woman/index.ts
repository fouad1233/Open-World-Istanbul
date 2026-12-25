import type { CharacterArchetype } from '@contracts';
import { citizen } from '@kit/person/wardrobe.ts';

export default {
  id: 'elder-woman',
  name: { tr: 'Teyze', en: 'Old woman' },
  look: (rng) => citizen(rng, { sex: 'female', age: 'elder', cold: 0.55 }),
  activities: { sit: 5, tea: 3, stand: 2, walk: 4, talk: 4 },
  walkSpeed: 0.9,
  courage: 0.3,
  lines: [
    { tr: 'Hoş geldin yavrum.', en: 'Welcome, my dear.', when: 'greet' },
    { tr: 'Aç mısın sen? Pek zayıflamışsın.', en: 'Are you hungry? You’ve got so thin.', when: 'greet' },
    { tr: 'Maşallah, boyuna posuna!', en: 'Bless you, look how you’ve grown!', when: 'greet' },
    { tr: 'Ay, ödüm koptu!', en: 'Oh, you scared me to death!', when: 'bump' },
    { tr: 'Dikkat etsene çocuğum!', en: 'Do be careful, child!', when: 'bump' },
    { tr: 'Allah’ım sen koru!', en: 'Lord protect us!', when: 'scared' },
    { tr: 'İmdat! Kimse yok mu?', en: 'Help! Is anybody there?', when: 'scared' },
    { tr: 'Annen seni böyle mi yetiştirdi?', en: 'Is that how your mother raised you?', when: 'angry' },
    { tr: 'Pazarda domates el yakıyor.', en: 'Tomatoes cost a fortune at the market.', when: 'idle' },
    { tr: 'Çamaşırı astım, yağmasa bari.', en: 'I’ve hung the washing out, let’s hope it stays dry.', when: 'idle' },
    { tr: 'Torun geliyor hafta sonu.', en: 'The grandchild’s coming at the weekend.', when: 'idle' },
  ],
  tags: ['local'],
} satisfies CharacterArchetype;
