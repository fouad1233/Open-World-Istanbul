import type { CharacterArchetype } from '@contracts';
import { brightColor, citizen, lightColor, quietColor, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'tourist',
  name: { tr: 'Turist', en: 'Tourist' },
  look(rng) {
    const look = citizen(rng, { visitor: true, age: some(rng, [['young', 45], ['adult', 40], ['elder', 15]]), cold: 0.15 });
    if (rng.chance(0.45)) look.bottom = { style: 'shorts', color: rng.pick(['#b7a98a', '#8d8a78', '#5c6470', '#d3cbb8', '#3f4a3c']) };
    if (look.top.style === 'suit' || look.top.style === 'coat' || look.top.style === 'vest') look.top = { style: 'tshirt', color: rng.chance(0.5) ? brightColor(rng) : lightColor(rng) };
    if (rng.chance(0.5)) look.hat = look.sex === 'female' && look.hair.style !== 'curly' ? { style: 'sun-hat', color: rng.pick(['#e2d3ab', '#efe6d0', '#c9ad75']) } : { style: 'cap', color: rng.chance(0.5) ? lightColor(rng) : brightColor(rng) };
    if (rng.chance(0.6)) look.backpack = rng.chance(0.5) ? brightColor(rng) : quietColor(rng);
    look.glasses = rng.chance(0.4);
    look.shoes.color = some(rng, [['#eeeae2', 4], ['#8a7355', 2], ['#5a5f66', 2]]);
    return look;
  },
  activities: { walk: 5, photo: 5, stand: 3, sit: 1, talk: 2, map: 2 },
  walkSpeed: 1.0,
  courage: 0.15,
  lines: [
    { tr: 'Merhaba! Doğru mu söyledim?', en: 'Merhaba! Did I say that right?', when: 'greet' },
    { tr: 'Affedersiniz, Galata Kulesi ne tarafta?', en: 'Excuse me, which way is Galata Tower?', when: 'greet' },
    { tr: 'Ay, pardon!', en: 'Oh, sorry!', when: 'bump' },
    { tr: 'Burada olmaz böyle şey, kaçalım!', en: 'This wasn’t in the guidebook, run!', when: 'scared' },
    { tr: 'Biri polis çağırsın!', en: 'Somebody call the police!', when: 'scared' },
    { tr: 'Çok ayıp, gerçekten!', en: 'That is really not okay!', when: 'angry' },
    { tr: 'Şu manzaraya bak, inanılmaz.', en: 'Look at that view, unbelievable.', when: 'idle' },
    { tr: 'Bir fotoğraf daha, söz son.', en: 'One more photo, last one, I promise.', when: 'idle' },
    { tr: 'Bu yokuşlar beni bitirdi.', en: 'These hills are killing me.', when: 'idle' },
  ],
  tags: ['visitor'],
} satisfies CharacterArchetype;
