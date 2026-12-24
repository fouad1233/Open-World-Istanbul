import type { CharacterArchetype } from '@contracts';
import { citizen, quietColor, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'musician',
  name: { tr: 'Sokak müzisyeni', en: 'Street musician' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.75) ? 'male' : 'female', age: some(rng, [['young', 65], ['adult', 35]]), cold: 0.4 });
    look.top = { style: some(rng, [['jacket', 4], ['shirt', 3], ['vest', 3]]), color: rng.pick(['#5a2f30', '#3b2c24', '#2f3d3a', '#1f2329', '#6b4a2f', '#7a3f3a']) };
    if (look.sex === 'male') {
      look.hair.style = some(rng, [['curly', 4], ['ponytail', 2], ['short', 4]]);
      look.beard = some(rng, [['full', 5], ['stubble', 3], ['none', 2]]);
    } else look.hair.style = some(rng, [['curly', 4], ['long', 5]]);
    if (rng.chance(0.55)) look.hat = { style: some(rng, [['flat-cap', 6], ['sun-hat', 1], ['beanie', 2]]), color: quietColor(rng) };
    return look;
  },
  activities: { music: 1 },
  walkSpeed: 1.2,
  courage: 0.3,
  lines: [
    { tr: 'Hoş geldiniz, bir istek var mı?', en: 'Welcome, any requests?', when: 'greet' },
    { tr: 'Eyvallah abi, sağ ol!', en: 'Cheers, brother, thank you!', when: 'greet' },
    { tr: 'Aman, saza dikkat!', en: 'Careful, the saz!', when: 'bump' },
    { tr: 'Sazımı alın, kaçıyoruz!', en: 'Grab my saz, we’re off!', when: 'scared' },
    { tr: 'Müziğe saygı biraz!', en: 'A little respect for the music!', when: 'angry' },
    { tr: 'Sıradaki türkü sevip de kavuşamayanlara gelsin.', en: 'The next song is for all who loved and lost.', when: 'idle' },
    { tr: 'Bir tel daha koptu, hay aksi.', en: 'Another string gone, damn it.', when: 'idle' },
    { tr: 'Bu şehir başlı başına bir türkü.', en: 'This city is a song all by itself.', when: 'idle' },
  ],
  tags: ['musician'],
} satisfies CharacterArchetype;
