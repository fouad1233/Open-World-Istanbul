import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'elder-man',
  name: { tr: 'Amca', en: 'Old man' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: 'elder', cold: 0.55 });
    if (!look.hat) look.hat = { style: some(rng, [['flat-cap', 5], ['none', 5]]), color: rng.pick(['#4c4840', '#3a3c40', '#6b6152', '#2b2d31']) };
    // Navy and brown, buttoned up, whatever the weather.
    if (look.top.style === 'tshirt') look.top.style = 'vest';
    return look;
  },
  activities: { sit: 5, tea: 5, stand: 2, walk: 3, talk: 2 },
  walkSpeed: 0.95,
  courage: 0.35,
  lines: [
    { tr: 'Aleykümselam evladım.', en: 'And peace upon you, my child.', when: 'greet' },
    { tr: 'Gel otur, bir çay söyleyeyim.', en: 'Come, sit, I’ll order you a tea.', when: 'greet' },
    { tr: 'Kimlerdensin sen?', en: 'Whose family are you from, then?', when: 'greet' },
    { tr: 'Yavaş evladım, dizlerim eskisi gibi değil.', en: 'Easy, child, my knees aren’t what they were.', when: 'bump' },
    { tr: 'Aman oğlum, koşma, kaldırım bozuk!', en: 'Don’t run, son, the pavement’s broken!', when: 'bump' },
    { tr: 'Tövbe tövbe, neler oluyor?', en: 'Good heavens, what’s going on?', when: 'scared' },
    { tr: 'Bizim zamanımızda böyle miydi?', en: 'Was it like this in our day?', when: 'angry' },
    { tr: 'Terbiyesiz!', en: 'No manners at all!', when: 'angry' },
    { tr: 'Buralar eskiden hep dutluktu.', en: 'This used to be all mulberry gardens.', when: 'idle' },
    { tr: 'Emekli maaşı yattı mı acaba?', en: 'I wonder if the pension’s in yet.', when: 'idle' },
    { tr: 'Lodos var, başım tuttu.', en: 'The south wind’s up, my head’s splitting.', when: 'idle' },
  ],
  tags: ['local'],
} satisfies CharacterArchetype;
