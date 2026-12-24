import type { CharacterArchetype } from '@contracts';
import { brightColor, citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'jogger',
  name: { tr: 'Koşucu', en: 'Runner' },
  look(rng) {
    const look = citizen(rng, { age: some(rng, [['young', 65], ['adult', 35]]), cold: 0.1 });
    look.build *= 0.45;
    look.top = { style: some(rng, [['tshirt', 7], ['hoodie', 2]]), color: rng.chance(0.6) ? brightColor(rng) : rng.pick(['#1f2329', '#f0ede6', '#3b4048']) };
    look.bottom = { style: some(rng, [['shorts', 7], ['trousers', 3]]), color: rng.pick(['#1a1c20', '#22252b', '#27324a']) };
    look.hair.style = look.sex === 'female' ? 'ponytail' : some(rng, [['short', 6], ['buzz', 3]]);
    look.shoes.color = brightColor(rng);
    look.glasses = false;
    if (rng.chance(0.25)) look.hat = { style: 'cap', color: rng.pick(['#1a1c20', '#f0ede6', '#a8322d']) };
    else delete look.hat;
    return look;
  },
  activities: { walk: 9, stand: 1 },
  walkSpeed: 1.6,
  courage: 0.25,
  lines: [
    { tr: 'Günaydın!', en: 'Morning!', when: 'greet' },
    { tr: 'Selam, tempo iyi mi?', en: 'Hi, how’s your pace?', when: 'greet' },
    { tr: 'Pardon, sağdan!', en: 'Sorry, on your right!', when: 'bump' },
    { tr: 'Yol verin lütfen!', en: 'Coming through, please!', when: 'bump' },
    { tr: 'Daha hızlı, daha hızlı!', en: 'Faster, faster!', when: 'scared' },
    { tr: 'Koşu yolunda durulmaz!', en: 'Don’t stand on the running track!', when: 'angry' },
    { tr: 'Son bir kilometre…', en: 'One last kilometre…', when: 'idle' },
    { tr: 'Maratona üç hafta kaldı.', en: 'Three weeks to the marathon.', when: 'idle' },
  ],
  tags: ['jogger'],
} satisfies CharacterArchetype;
