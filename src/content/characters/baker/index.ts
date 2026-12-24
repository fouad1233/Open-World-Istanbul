import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'baker',
  name: { tr: 'Fırıncı', en: 'Baker' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['young', 25], ['adult', 60], ['elder', 15]]), cold: 0 });
    look.top = { style: 'apron', color: '#efece4', accent: '#e4ddcc' };
    look.bottom = { style: 'trousers', color: '#cfc9bb' };
    look.hat = { style: some(rng, [['cap', 6], ['chef', 4]]), color: '#f0ede6' };
    look.beard = some(rng, [['stubble', 4], ['moustache', 4], ['none', 2]]);
    look.shoes.color = '#d8d2c4';
    return look;
  },
  activities: { stand: 1 },
  walkSpeed: 1.15,
  courage: 0.5,
  lines: [
    { tr: 'Ekmek şimdi çıktı, buyur.', en: 'Bread’s just out, here you go.', when: 'greet' },
    { tr: 'Sıcacık pide var!', en: 'Warm pide here!', when: 'sell' },
    { tr: 'Kürek geliyor, dikkat!', en: 'Mind the peel!', when: 'bump' },
    { tr: 'Fırın patlıyor, kaçın!', en: 'The oven’s going, run!', when: 'scared' },
    { tr: 'Ekmeğe öyle davranılmaz!', en: 'That’s no way to treat bread!', when: 'angry' },
    { tr: 'Hamur dinlensin, biz de dinlenelim.', en: 'Let the dough rest, and us with it.', when: 'idle' },
  ],
  tags: ['seller', 'worker'],
} satisfies CharacterArchetype;
