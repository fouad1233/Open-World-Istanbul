import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'doctor',
  name: { tr: 'Doktor', en: 'Doctor' },
  look(rng) {
    const look = citizen(rng, { age: some(rng, [['adult', 80], ['elder', 20]]), cold: 0.2 });
    look.top = { style: 'coat', color: '#f0f1ee', accent: '#9db7c4' };
    look.bottom = { style: 'trousers', color: rng.pick(['#2b3446', '#3a3c40', '#5a6a78']) };
    look.shoes.color = '#e9e6de';
    look.glasses = rng.chance(0.5);
    delete look.hat;
    return look;
  },
  activities: { stand: 3, walk: 3, phone: 1 },
  walkSpeed: 1.4,
  courage: 0.5,
  lines: [
    { tr: 'Geçmiş olsun, şikâyetiniz nedir?', en: 'Get well soon, what’s the trouble?', when: 'greet' },
    { tr: 'Müsaade edin, acil var!', en: 'Let me through, it’s an emergency!', when: 'bump' },
    { tr: 'Sedye getirin, çabuk!', en: 'Bring a stretcher, quick!', when: 'scared' },
    { tr: 'Burası hastane, sesinizi alçaltın.', en: 'This is a hospital, lower your voice.', when: 'angry' },
    { tr: 'Otuz saattir nöbetteyim.', en: 'I’ve been on duty for thirty hours.', when: 'idle' },
  ],
  tags: ['worker'],
} satisfies CharacterArchetype;
