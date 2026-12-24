import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'street-sweeper',
  name: { tr: 'Temizlik işçisi', en: 'Street sweeper' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.85) ? 'male' : 'female', age: 'adult', cold: 0.4 });
    look.top = { style: 'uniform', color: '#2f5a48', accent: '#e06a1c' };
    look.bottom = { style: 'trousers', color: '#2a4c3e' };
    if (look.hair.style !== 'headscarf') look.hat = { style: 'cap', color: rng.pick(['#e06a1c', '#2f5a48']) };
    if (look.sex === 'male') look.beard = some(rng, [['moustache', 4], ['stubble', 4], ['none', 2]]);
    look.shoes.color = '#26211f';
    return look;
  },
  activities: { sweep: 8, stand: 1, tea: 1 },
  walkSpeed: 1.1,
  courage: 0.4,
  lines: [
    { tr: 'Günaydın.', en: 'Good morning.', when: 'greet' },
    { tr: 'Kolay gelsin demek yok mu?', en: 'Not even a “good luck with it”?', when: 'greet' },
    { tr: 'Orayı yeni süpürdüm!', en: 'I’ve just swept there!', when: 'bump' },
    { tr: 'Aman, kaçın!', en: 'Look out, run!', when: 'scared' },
    { tr: 'Çöp kutusu iki adım ötede!', en: 'The bin is two steps away!', when: 'angry' },
    { tr: 'Şu izmaritleri yere atmasalar…', en: 'If only they’d stop dropping their cigarette ends…', when: 'idle' },
    { tr: 'Yaprak bitmez bu sokakta.', en: 'There’s no end to the leaves in this street.', when: 'idle' },
    { tr: 'Sabah dörtte kalktım ben.', en: 'I was up at four this morning.', when: 'idle' },
  ],
  carries: 'broom',
  tags: ['worker'],
} satisfies CharacterArchetype;
