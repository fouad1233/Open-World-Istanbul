import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'local-woman',
  name: { tr: 'Mahalleli', en: 'Local woman' },
  look: (rng) => citizen(rng, { sex: 'female', age: some(rng, [['young', 38], ['adult', 42], ['elder', 20]]) }),
  activities: { walk: 6, stand: 2, sit: 1, phone: 2, talk: 3, shop: 2 },
  walkSpeed: 1.2,
  courage: 0.25,
  lines: [
    { tr: 'Merhaba canım.', en: 'Hello, dear.', when: 'greet' },
    { tr: 'Kolay gelsin, hayırlı işler.', en: 'May your work go well.', when: 'greet' },
    { tr: 'Ay, dikkat etsene!', en: 'Hey, careful!', when: 'bump' },
    { tr: 'Pardon da, yol koskoca!', en: 'Excuse me, the road is wide enough!', when: 'bump' },
    { tr: 'İmdat! Yardım edin!', en: 'Help! Somebody help!', when: 'scared' },
    { tr: 'Çocuklar, içeri girin, çabuk!', en: 'Kids, get inside, quick!', when: 'scared' },
    { tr: 'Ayıp ayıp, terbiyesiz!', en: 'Shame on you, how rude!', when: 'angry' },
    { tr: 'Hiç utanman yok mu senin?', en: 'Have you no shame at all?', when: 'angry' },
    { tr: 'Pazarda domates yine pahalanmış.', en: 'Tomatoes have gone up again at the market.', when: 'idle' },
    { tr: 'Vapuru kaçıracağım, neyse öbürüne binerim.', en: 'I’ll miss the ferry. Oh well, I’ll take the next.', when: 'idle' },
    { tr: 'Hava ne güzel bugün, maşallah.', en: 'What lovely weather today.', when: 'idle' },
  ],
  tags: ['local'],
} satisfies CharacterArchetype;
