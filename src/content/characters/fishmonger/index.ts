import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'fishmonger',
  name: { tr: 'Balık satıcısı', en: 'Fishmonger' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['young', 25], ['adult', 60], ['elder', 15]]), cold: 0.6 });
    look.top = { style: 'apron', color: rng.pick(['#33415c', '#5a2f30', '#4b5058', '#c8d4df']), accent: rng.pick(['#2b6a8f', '#e6e1d6', '#d9641e']) };
    look.bottom = { style: 'trousers', color: '#26303c' };
    look.hat = { style: some(rng, [['beanie', 5], ['cap', 4], ['none', 1]]), color: rng.pick(['#27324a', '#a8322d', '#2b2d31']) };
    look.beard = some(rng, [['moustache', 5], ['stubble', 4], ['full', 1]]);
    look.shoes.color = '#d9a02e';
    return look;
  },
  activities: { sell: 8, stand: 1 },
  walkSpeed: 1.15,
  courage: 0.6,
  lines: [
    { tr: 'Hamsiye gel, hamsiye!', en: 'Come and get your anchovies!', when: 'sell' },
    { tr: 'Canlı canlı, denizden yeni çıktı!', en: 'Alive and kicking, straight from the sea!', when: 'sell' },
    { tr: 'Ayıklayalım mı abla?', en: 'Shall I clean it for you?', when: 'greet' },
    { tr: 'Yer ıslak, kayma!', en: 'The floor’s wet, don’t slip!', when: 'bump' },
    { tr: 'Tezgâhı toplayın!', en: 'Pack up the stall!', when: 'scared' },
    { tr: 'Balığa elleme!', en: 'Hands off the fish!', when: 'angry' },
    { tr: 'Kediler yine sıraya girmiş.', en: 'The cats are queuing up again.', when: 'idle' },
  ],
  tags: ['seller'],
} satisfies CharacterArchetype;
