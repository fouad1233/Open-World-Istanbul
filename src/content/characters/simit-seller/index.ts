import type { CharacterArchetype } from '@contracts';
import { citizen, some } from '@kit/person/wardrobe.ts';

export default {
  id: 'simit-seller',
  name: { tr: 'Simitçi', en: 'Simit seller' },
  look(rng) {
    const look = citizen(rng, { sex: 'male', age: some(rng, [['adult', 60], ['elder', 30], ['young', 10]]), cold: 0.3 });
    look.top = { style: 'apron', color: rng.pick(['#e8e4da', '#dfe4e8', '#c8d0d6', '#b9b3a4']), accent: rng.pick(['#a8322d', '#8c1d2a', '#f0ede6']) };
    look.bottom = { style: 'trousers', color: rng.pick(['#26282d', '#3a3c40', '#4a463f']) };
    look.hat = { style: some(rng, [['cap', 5], ['flat-cap', 3], ['chef', 1]]), color: rng.pick(['#a8322d', '#f0ede6', '#33363c', '#5a5148']) };
    if (look.hat.style === 'chef') look.hat.color = '#f2efe8';
    look.beard = some(rng, [['moustache', 5], ['stubble', 3], ['none', 2]]);
    look.shoes.color = '#26211f';
    return look;
  },
  activities: { sell: 9, stand: 1 },
  walkSpeed: 1.1,
  courage: 0.5,
  lines: [
    { tr: 'Taze simit, sıcak sıcak!', en: 'Fresh simit, nice and hot!', when: 'sell' },
    { tr: 'Simitçi geldi, simitçi!', en: 'Simit man is here!', when: 'sell' },
    { tr: 'Çıtır çıtır, fırından yeni çıktı!', en: 'Crisp ones, straight from the oven!', when: 'sell' },
    { tr: 'Buyur abi, kaç tane olsun?', en: 'Here you go, how many?', when: 'greet' },
    { tr: 'Hoş geldin, peynirli mi sade mi?', en: 'Welcome. With cheese or plain?', when: 'greet' },
    { tr: 'Aman, tezgâha dikkat!', en: 'Mind the stall!', when: 'bump' },
    { tr: 'Eyvah, simitler gitti!', en: 'Oh no, my simits!', when: 'scared' },
    { tr: 'Ekmeğimle oynama kardeşim!', en: 'Don’t mess with my living, brother!', when: 'angry' },
    { tr: 'Martılar yine aç bu sabah.', en: 'The gulls are hungry again this morning.', when: 'idle' },
  ],
  carries: 'simit',
  tags: ['seller', 'work'],
} satisfies CharacterArchetype;
