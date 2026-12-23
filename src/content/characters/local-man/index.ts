import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'local-man',
  name: { tr: 'Mahalleli', en: 'Local man' },
  look: (rng) => citizen(rng, { sex: 'male', age: some(rng, [['young', 35], ['adult', 45], ['elder', 20]]) }),
  activities: { walk: 6, stand: 2, sit: 2, phone: 2, talk: 2, tea: 1 },
  walkSpeed: 1.3,
  courage: 0.45,
  lines: [
    { tr: 'Selamünaleyküm.', en: 'Peace be upon you.', when: 'greet' },
    { tr: 'Kolay gelsin.', en: 'May it come easy.', when: 'greet' },
    { tr: 'Hayırdır, bir şey mi lazım?', en: 'What’s up, need something?', when: 'greet' },
    { tr: 'Önüne baksana kardeşim!', en: 'Watch where you’re going, brother!', when: 'bump' },
    { tr: 'Yavaş yahu, yangın mı var?', en: 'Easy now, is there a fire?', when: 'bump' },
    { tr: 'Aman Allah’ım, kaçın!', en: 'Oh my God, run!', when: 'scared' },
    { tr: 'Polisi arayın, çabuk!', en: 'Call the police, quick!', when: 'scared' },
    { tr: 'Sen kiminle konuştuğunu sanıyorsun?', en: 'Who do you think you’re talking to?', when: 'angry' },
    { tr: 'Gel lan buraya!', en: 'Get over here, you!', when: 'angry' },
    { tr: 'Trafik yine kilit…', en: 'Traffic’s locked up again…', when: 'idle' },
    { tr: 'Akşama maç var, unutma.', en: 'There’s a match tonight, don’t forget.', when: 'idle' },
    { tr: 'Çay koy da içelim.', en: 'Pour some tea, let’s have a glass.', when: 'idle' },
  ],
  tags: ['local'],
} satisfies CharacterArchetype;
