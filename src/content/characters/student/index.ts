import type { CharacterArchetype } from '@contracts';
import { brightColor, citizen, clothColor, quietColor, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'student',
  name: { tr: 'Öğrenci', en: 'Student' },
  look(rng) {
    const look = citizen(rng, { age: 'young', cold: 0.45 });
    look.build *= 0.7;
    if (rng.chance(0.75)) look.backpack = some(rng, [[quietColor(rng), 3], [brightColor(rng), 1]]);
    if (look.hair.style !== 'headscarf' && rng.chance(0.5)) look.top = { style: some(rng, [['hoodie', 3], ['tshirt', 3], ['sweater', 1]]), color: clothColor(rng) };
    if (look.top.style === 'suit' || look.top.style === 'coat') look.top.style = 'jacket';
    look.shoes.color = some(rng, [['#efece6', 4], ['#26272b', 2], ['#a33a30', 1], ['#2f4a72', 1]]);
    look.glasses = rng.chance(0.3);
    return look;
  },
  activities: { walk: 6, phone: 4, sit: 2, talk: 3, photo: 1, music: 1 },
  walkSpeed: 1.45,
  courage: 0.3,
  lines: [
    { tr: 'Selam!', en: 'Hi!', when: 'greet' },
    { tr: 'Naber?', en: 'What’s up?', when: 'greet' },
    { tr: 'Hocam pardon!', en: 'Oops, sorry mate!', when: 'bump' },
    { tr: 'Yavaş abi ya!', en: 'Easy, man!', when: 'bump' },
    { tr: 'Oha, kaç kaç kaç!', en: 'Whoa, run run run!', when: 'scared' },
    { tr: 'Abi ne oluyor burada?', en: 'Dude, what is going on here?', when: 'scared' },
    { tr: 'Derdin ne senin ya?', en: 'What’s your problem?', when: 'angry' },
    { tr: 'Yarın vize var, ben hâlâ buradayım.', en: 'Midterm tomorrow and I’m still here.', when: 'idle' },
    { tr: 'Akbil’de para kalmamış, tüh.', en: 'No credit left on my card, damn.', when: 'idle' },
    { tr: 'Kadıköy’e geçelim mi akşam?', en: 'Shall we cross to Kadıköy tonight?', when: 'idle' },
  ],
  tags: ['local', 'young'],
} satisfies CharacterArchetype;
