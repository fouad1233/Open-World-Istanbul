import type { WeaponDef } from '@contracts';
import '@contracts/ext/combat.ts';

/** Range is the reach from the middle of the body. A blow of 260 newton-seconds knocks a person down. */
export default [
  {
    id: 'oklava', name: { tr: 'Baklava oklavası', en: 'Baklava rolling pin' }, about: { tr: 'Kırk kat yufka açtı, bir de seninle uğraşmasın.', en: 'It has rolled forty layers of pastry. Do not add to its work.' },
    kind: 'melee', damage: 22, range: 1.55, rate: 95, magazine: 0, spread: 0, price: 180, prop: 'baseball-bat', melee: { combo: ['swing', 'swing'], push: 240 }, oneHanded: true,
  },
  {
    id: 'bat', name: { tr: 'Beyzbol sopası', en: 'Baseball bat' }, about: { tr: 'Bu şehirde kimse beyzbol oynamaz. Sormayalım.', en: 'Nobody plays baseball in this town. We will not ask.' },
    kind: 'melee', damage: 32, range: 1.75, rate: 70, magazine: 0, spread: 0, price: 650, prop: 'baseball-bat', melee: { combo: ['swing', 'swing', 'swing'], push: 330 },
  },
  {
    id: 'knife', name: { tr: 'Kurban bıçağı', en: 'Butcher’s knife' }, about: { tr: 'Bayramdan kalma. Sessiz ve keskin.', en: 'Left over from the holidays. Quiet and sharp.' },
    kind: 'melee', damage: 44, range: 1.3, rate: 105, magazine: 0, spread: 0, price: 420, prop: 'knife', melee: { combo: ['swing', 'punch'], push: 60 }, oneHanded: true,
  },
] satisfies WeaponDef[];
