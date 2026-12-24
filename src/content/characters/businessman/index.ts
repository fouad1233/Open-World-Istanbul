import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'businessman',
  name: { tr: 'İş insanı', en: 'Businessman' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['adult', 80], ['elder', 20]]), cold: 0.4 }), color = rng.pick(['#1f2126', '#262b38', '#33373f', '#2e2a28']);
    look.top = { style: 'suit', color, accent: rng.pick(['#7a1f26', '#27406b', '#3b3f46', '#5a4a2c']) };
    look.bottom = { style: 'trousers', color };
    look.shoes.color = rng.pick(['#1b1614', '#3a2519']);
    look.beard = some(rng, [['none', 6], ['stubble', 3], ['full', 1]]);
    delete look.hat;
    return look;
  },
  activities: { walk: 6, phone: 5, tea: 1 },
  walkSpeed: 1.4,
  courage: 0.35,
  lines: [
    { tr: 'Merhaba, kartımı vereyim.', en: 'Hello, let me give you my card.', when: 'greet' },
    { tr: 'Önünüze baksanıza beyefendi!', en: 'Do look where you’re going!', when: 'bump' },
    { tr: 'Şoför! Şoför nerede?', en: 'My driver! Where’s my driver?', when: 'scared' },
    { tr: 'Avukatım sizi arar.', en: 'My lawyer will be in touch.', when: 'angry' },
    { tr: 'Dolar kaç oldu?', en: 'What’s the dollar at?', when: 'idle' },
    { tr: 'İhaleyi alırsak yemek benden.', en: 'If we win the tender, dinner’s on me.', when: 'idle' },
  ],
  carries: 'briefcase',
  tags: ['office-worker'],
} satisfies CharacterArchetype;
