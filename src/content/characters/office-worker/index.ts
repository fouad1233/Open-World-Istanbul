import type { CharacterArchetype } from '@contracts';
import { citizen, lightColor, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'office-worker',
  name: { tr: 'Beyaz yakalı', en: 'Office worker' },
  look(rng) {
    const look = citizen(rng, { age: some(rng, [['young', 45], ['adult', 55]]), cold: 0.45 }), woman = look.sex === 'female';
    const color = rng.pick(['#262b38', '#2f3238', '#1f2126', '#3a4252', '#5b5148', '#6d7076']);
    look.top = some(rng, [[{ style: 'suit' as const, color }, 5], [{ style: 'shirt' as const, color: lightColor(rng) }, 4], [{ style: 'coat' as const, color }, 1]]);
    look.bottom = { style: woman && look.hair.style !== 'headscarf' && rng.chance(0.4) ? 'skirt' : 'trousers', color };
    look.shoes.color = rng.pick(['#1b1614', '#3a2519', '#17171a']);
    delete look.hat;
    if (look.beard === 'moustache') look.beard = 'stubble';
    if (rng.chance(0.25)) look.backpack = '#23262b';
    return look;
  },
  activities: { walk: 7, phone: 4, tea: 1, talk: 1 },
  walkSpeed: 1.45,
  courage: 0.25,
  lines: [
    { tr: 'Merhaba, acelem var kusura bakmayın.', en: 'Hello, sorry, I’m in a hurry.', when: 'greet' },
    { tr: 'Buyurun?', en: 'Yes?', when: 'greet' },
    { tr: 'Pardon, toplantıya geç kaldım!', en: 'Sorry, I’m late for a meeting!', when: 'bump' },
    { tr: 'Kahvem döküldü ya!', en: 'My coffee, oh no!', when: 'bump' },
    { tr: 'Güvenlik! Güvenlik!', en: 'Security! Security!', when: 'scared' },
    { tr: 'Sizi şikâyet edeceğim.', en: 'I’ll be filing a complaint.', when: 'angry' },
    { tr: 'Bu mail de bekleyebilirdi.', en: 'That e-mail could have waited.', when: 'idle' },
    { tr: 'Metrobüste yine nefes alamadım.', en: 'Couldn’t breathe on the metrobus again.', when: 'idle' },
    { tr: 'Cuma olsa da gitsek.', en: 'Roll on Friday.', when: 'idle' },
  ],
  tags: ['office-worker'],
} satisfies CharacterArchetype;
