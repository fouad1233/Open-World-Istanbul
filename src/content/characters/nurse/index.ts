import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'nurse',
  name: { tr: 'Hemşire', en: 'Nurse' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.75) ? 'female' : 'male', age: some(rng, [['young', 55], ['adult', 45]]), cold: 0 }), color = rng.pick(['#5f9ea6', '#4f7f9c', '#7a9f8a']);
    look.top = { style: 'tshirt', color };
    look.bottom = { style: 'trousers', color };
    if (look.sex === 'female' && look.hair.style !== 'headscarf') look.hair.style = some(rng, [['bun', 5], ['ponytail', 5]]);
    if (look.hair.style === 'headscarf') look.top.style = 'sweater';
    look.shoes.color = '#f0ede6';
    delete look.hat;
    return look;
  },
  activities: { stand: 3, walk: 4 },
  walkSpeed: 1.45,
  courage: 0.45,
  lines: [
    { tr: 'Buyurun, sıra numaranız?', en: 'Yes, your queue number?', when: 'greet' },
    { tr: 'Geçmiş olsun.', en: 'Get well soon.', when: 'greet' },
    { tr: 'Pardon, serum taşıyorum!', en: 'Sorry, carrying a drip!', when: 'bump' },
    { tr: 'Doktor bey, koşun!', en: 'Doctor, come quick!', when: 'scared' },
    { tr: 'Ziyaret saati bitti!', en: 'Visiting hours are over!', when: 'angry' },
    { tr: 'Bir çay içemedim sabahtan beri.', en: 'Not one tea since this morning.', when: 'idle' },
  ],
  tags: ['worker'],
} satisfies CharacterArchetype;
