import type { CharacterArchetype } from '@contracts';
import { brightColor, citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'child',
  name: { tr: 'Çocuk', en: 'Child' },
  look(rng) {
    const look = citizen(rng, { age: 'child', cold: 0.3 });
    if (rng.chance(0.65)) look.top.color = brightColor(rng);
    if (rng.chance(0.4)) look.backpack = brightColor(rng);
    if (!look.hat && rng.chance(0.2)) look.hat = { style: some(rng, [['cap', 3], ['beanie', 1]]), color: brightColor(rng) };
    return look;
  },
  activities: { walk: 6, stand: 1, talk: 1 },
  walkSpeed: 1.35,
  courage: 0.05,
  lines: [
    { tr: 'Merhaba abi!', en: 'Hi, mister!', when: 'greet' },
    { tr: 'Abi, top oynayalım mı?', en: 'Hey, want to play football?', when: 'greet' },
    { tr: 'Senin araban mı o?', en: 'Is that your car?', when: 'greet' },
    { tr: 'Of ya, çarptın!', en: 'Ow, you bumped me!', when: 'bump' },
    { tr: 'Pardon!', en: 'Sorry!', when: 'bump' },
    { tr: 'Anne!', en: 'Mum!', when: 'scared' },
    { tr: 'Kaçın, kaçın!', en: 'Run, run!', when: 'scared' },
    { tr: 'Babama söyleyeceğim!', en: 'I’m telling my dad!', when: 'angry' },
    { tr: 'Sona kalan dona kalır!', en: 'Last one there’s a rotten egg!', when: 'idle' },
    { tr: 'Martıya simit attım, kaptı!', en: 'I threw simit to the gull and it caught it!', when: 'idle' },
    { tr: 'Bugün ödev yok!', en: 'No homework today!', when: 'idle' },
  ],
  tags: ['kid'],
} satisfies CharacterArchetype;
