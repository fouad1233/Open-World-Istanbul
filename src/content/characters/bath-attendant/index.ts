import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'bath-attendant',
  name: { tr: 'Tellak', en: 'Bath attendant' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['adult', 75], ['elder', 25]]), cold: 0 });
    look.build = Math.min(1, look.build + 0.25);
    look.top = { style: 'tshirt', color: '#e9e4da' };
    // The striped bath cloth, wrapped around the hips.
    look.bottom = { style: 'skirt', color: rng.pick(['#8c2a2a', '#2f4a6b', '#a06a2c']) };
    look.beard = some(rng, [['moustache', 7], ['stubble', 3]]);
    look.shoes.color = '#6b4a2f';
    delete look.hat;
    look.glasses = false;
    return look;
  },
  activities: { stand: 1 },
  walkSpeed: 1.05,
  courage: 0.6,
  lines: [
    { tr: 'Hoş geldin, göbek taşına buyur.', en: 'Welcome, to the warm stone, please.', when: 'greet' },
    { tr: 'Kese mi, köpük mü?', en: 'Scrub or foam?', when: 'greet' },
    { tr: 'Yerler kaygan, dikkat!', en: 'Slippery floor, careful!', when: 'bump' },
    { tr: 'Peştamalı kap, kaç!', en: 'Grab your towel and run!', when: 'scared' },
    { tr: 'Hamamda kavga olmaz!', en: 'No fighting in the bath!', when: 'angry' },
    { tr: 'Bir kese attırdın mı, tüy gibi olursun.', en: 'One good scrub and you’re light as a feather.', when: 'idle' },
  ],
  tags: ['worker'],
} satisfies CharacterArchetype;
