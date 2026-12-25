import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'worker',
  name: { tr: 'İşçi', en: 'Workman' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['young', 35], ['adult', 65]]), cold: 0.4 });
    look.top = { style: 'uniform', color: rng.pick(['#33415c', '#4b5058', '#5b5348', '#2b3038']), accent: rng.pick(['#e06a1c', '#c8d02a', '#e06a1c']) };
    look.bottom = { style: some(rng, [['trousers', 6], ['jeans', 4]]), color: rng.pick(['#2e3644', '#4a463f', '#3a3c40']) };
    look.hat = { style: some(rng, [['hard-hat', 6], ['cap', 2], ['none', 3]]), color: rng.pick(['#e9c22e', '#f0ede6', '#d9641e']) };
    look.beard = some(rng, [['stubble', 5], ['moustache', 3], ['none', 2]]);
    look.shoes.color = '#4a3a2f';
    look.glasses = false;
    return look;
  },
  activities: { walk: 4, stand: 4, tea: 3, talk: 2, phone: 1 },
  walkSpeed: 1.25,
  courage: 0.6,
  lines: [
    { tr: 'Kolay gelsin usta.', en: 'Good luck with the work, boss.', when: 'greet' },
    { tr: 'Buyur birader?', en: 'Yes, mate?', when: 'greet' },
    { tr: 'Dikkat, çalışma var!', en: 'Careful, men at work!', when: 'bump' },
    { tr: 'Aman abi, demir geçiyor!', en: 'Watch out, steel coming through!', when: 'bump' },
    { tr: 'Kaçın, iskele gidiyor!', en: 'Run, the scaffolding’s going!', when: 'scared' },
    { tr: 'Bana bak, tepemi attırma!', en: 'Look here, don’t wind me up!', when: 'angry' },
    { tr: 'Usta çağırdı mı, çay hazırdır.', en: 'When the boss calls, the tea is ready.', when: 'idle' },
    { tr: 'Bu boruyu üçüncü kez kazıyoruz.', en: 'Third time we’re digging up this pipe.', when: 'idle' },
    { tr: 'Paydosa kaç dakika var?', en: 'How long till we knock off?', when: 'idle' },
  ],
  tags: ['worker'],
} satisfies CharacterArchetype;
