import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'captain',
  name: { tr: 'Kaptan', en: 'Captain' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.9) ? 'male' : 'female', age: some(rng, [['adult', 65], ['elder', 35]]), cold: 0.5 });
    look.top = { style: some(rng, [['suit', 5], ['shirt', 3], ['sweater', 2]]), color: '#1f2a40' };
    if (look.top.style === 'shirt') look.top.color = '#f0ede6';
    look.bottom = { style: 'trousers', color: '#1b2333' };
    look.hair.style = look.sex === 'female' ? 'bun' : 'short';
    look.hat = { style: 'captain', color: '#f0ede6' };
    if (look.sex === 'male') look.beard = some(rng, [['full', 4], ['moustache', 3], ['none', 3]]);
    look.shoes.color = '#17171a';
    delete look.backpack;
    return look;
  },
  activities: { stand: 5, tea: 3, walk: 2, talk: 1 },
  walkSpeed: 1.15,
  courage: 0.75,
  lines: [
    { tr: 'Hoş geldiniz gemiye.', en: 'Welcome aboard.', when: 'greet' },
    { tr: 'Selametle!', en: 'Fair winds!', when: 'greet' },
    { tr: 'İskeleye dikkat, kaygan.', en: 'Mind the pier, it’s slippery.', when: 'bump' },
    { tr: 'Can yeleklerini alın!', en: 'Get the life jackets!', when: 'scared' },
    { tr: 'Bu gemide benim sözüm geçer!', en: 'On this ship my word goes!', when: 'angry' },
    { tr: 'Akıntı ters bugün.', en: 'The current’s against us today.', when: 'idle' },
    { tr: 'Karşıya yirmi dakika, bir çaylık yol.', en: 'Twenty minutes across, one glass of tea.', when: 'idle' },
    { tr: 'Sis basarsa seferler iptal.', en: 'If the fog comes in, sailings are off.', when: 'idle' },
  ],
  tags: ['captain', 'worker'],
} satisfies CharacterArchetype;
