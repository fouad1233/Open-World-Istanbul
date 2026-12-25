import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'fan',
  name: { tr: 'Taraftar', en: 'Football fan' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.8) ? 'male' : 'female', age: some(rng, [['young', 75], ['adult', 25]]), cold: 0.3 });
    // An invented club: orange and navy.
    look.top = { style: some(rng, [['jersey', 8], ['hoodie', 2]]), color: '#c4511f', accent: '#1f2a44' };
    look.bottom.style = 'jeans';
    look.bottom.color = rng.pick(['#2c3a52', '#23262d', '#3d5272']);
    if (look.hair.style !== 'headscarf' && rng.chance(0.35)) look.hat = { style: some(rng, [['beanie', 6], ['cap', 4]]), color: rng.pick(['#c4511f', '#1f2a44']) };
    return look;
  },
  activities: { walk: 6, talk: 4, stand: 1 },
  walkSpeed: 1.45,
  courage: 0.75,
  lines: [
    { tr: 'Bu akşam bizim, bizim!', en: 'Tonight is ours!', when: 'greet' },
    { tr: 'Maça mı kardeşim?', en: 'Off to the match, brother?', when: 'greet' },
    { tr: 'Pardon, coştuk biraz!', en: 'Sorry, got carried away!', when: 'bump' },
    { tr: 'Dağılın, dağılın!', en: 'Scatter, scatter!', when: 'scared' },
    { tr: 'Hakem! Sen de mi?', en: 'You too, ref?', when: 'angry' },
    { tr: 'Tribün bizi bekler!', en: 'The stands are waiting for us!', when: 'idle' },
    { tr: 'Üç sıfır alırız, yaz bir kenara.', en: 'Three-nil, write it down.', when: 'idle' },
  ],
  tags: ['fan'],
} satisfies CharacterArchetype;
