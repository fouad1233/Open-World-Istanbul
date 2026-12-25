import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'police',
  name: { tr: 'Polis memuru', en: 'Police officer' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.8) ? 'male' : 'female', age: some(rng, [['young', 50], ['adult', 50]]) });
    look.build = 0.3 + look.build * 0.5;
    look.top = { style: 'uniform', color: '#27344f', accent: '#c8e01e' };
    look.bottom = { style: 'trousers', color: '#1d2536' };
    look.hat = { style: 'police-cap', color: '#1d2536' };
    look.shoes.color = '#17171a';
    look.hair.style = look.sex === 'female' ? 'bun' : some(rng, [['short', 3], ['buzz', 2]]);
    if (look.hair.color === '#e2dfd8') look.hair.color = '#85817b';
    look.beard = look.sex === 'male' ? some(rng, [['none', 6], ['stubble', 2], ['moustache', 2]]) : 'none';
    look.glasses = rng.chance(0.15);
    delete look.backpack;
    return look;
  },
  activities: { patrol: 7, stand: 3, talk: 1 },
  walkSpeed: 1.25,
  courage: 1,
  lines: [
    { tr: 'İyi günler, buyurun.', en: 'Good day, how can I help?', when: 'greet' },
    { tr: 'Kimlik lütfen.', en: 'ID, please.', when: 'greet' },
    { tr: 'Dikkat edin beyefendi.', en: 'Careful there, sir.', when: 'bump' },
    { tr: 'Merkez, destek istiyorum!', en: 'Control, I need backup!', when: 'scared' },
    { tr: 'Dur! Polis!', en: 'Stop! Police!', when: 'angry' },
    { tr: 'Ellerini göreyim, yavaşça!', en: 'Let me see your hands, slowly!', when: 'angry' },
    { tr: 'Burası sakin, merkez.', en: 'All quiet here, control.', when: 'idle' },
    { tr: 'Araç burada bekleyemez, ilerleyelim.', en: 'No stopping here, move along.', when: 'idle' },
  ],
  tags: ['police', 'armed'],
} satisfies CharacterArchetype;
