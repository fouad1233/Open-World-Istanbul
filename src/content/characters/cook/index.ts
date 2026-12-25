import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'cook',
  name: { tr: 'Aşçı', en: 'Cook' },
  look(rng) {
    const look = citizen(rng, { sex: rng.chance(0.8) ? 'male' : 'female', age: some(rng, [['adult', 70], ['young', 20], ['elder', 10]]), cold: 0.2 });
    look.build = Math.min(1, look.build + 0.15);
    look.top = { style: 'apron', color: '#f0eee8', accent: rng.pick(['#f2efe8', '#2b2f36', '#7a1f26']) };
    look.bottom = { style: 'trousers', color: rng.pick(['#26282d', '#4b5058']) };
    if (look.hair.style !== 'headscarf') look.hat = { style: 'chef', color: '#f2efe8' };
    if (look.sex === 'male') look.beard = some(rng, [['moustache', 6], ['stubble', 2], ['none', 2]]);
    look.shoes.color = '#26211f';
    return look;
  },
  activities: { stand: 3, tea: 1 },
  walkSpeed: 1.2,
  courage: 0.6,
  lines: [
    { tr: 'Buyur, ne pişireyim?', en: 'Yes, what shall I cook you?', when: 'greet' },
    { tr: 'Tencere yemeği var, ev usulü.', en: 'Home-style stew today.', when: 'sell' },
    { tr: 'Dönerin en güzel yeri şimdi!', en: 'Best part of the doner right now!', when: 'sell' },
    { tr: 'Sıcak geçiyor, sıcak!', en: 'Hot, coming through!', when: 'bump' },
    { tr: 'Ocağı kapatın, kaçın!', en: 'Turn off the stove and run!', when: 'scared' },
    { tr: 'Mutfağımda işin ne?', en: 'What are you doing in my kitchen?', when: 'angry' },
    { tr: 'Tuzunu eksik etme, fazla da kaçırma.', en: 'Not too little salt, and not too much.', when: 'idle' },
  ],
  tags: ['worker', 'seller'],
} satisfies CharacterArchetype;
