import type { WeaponDef } from '@contracts';
import '@contracts/ext/combat.ts';

/** `magazine` 5: what one purchase and one find bring with them. */
export default [
  {
    id: 'tomato', name: { tr: 'Ezik domates', en: 'Overripe tomato' }, about: { tr: 'Pazarın son saati. Kötü tiyatroya da olur.', en: 'Last hour of the market. Also good for bad theatre.' },
    kind: 'thrown', damage: 1, range: 30, rate: 80, magazine: 5, spread: 1.2, price: 60, prop: 'apple', projectile: { speed: 17, gravity: 1, effect: 'splat', radius: 0.5 }, oneHanded: true,
  },
  {
    id: 'shoe', name: { tr: 'Sol ayakkabı', en: 'Left shoe' }, about: { tr: 'Anadan yadigâr isabet.', en: 'Every mother in the city hits with it.' },
    kind: 'thrown', damage: 9, range: 28, rate: 70, magazine: 5, spread: 0.6, price: 90, prop: 'shoe', hold: null, projectile: { speed: 18, gravity: 1, effect: 'thump', radius: 0.4 }, oneHanded: true,
  },
  {
    id: 'firecracker', name: { tr: 'Torpil', en: 'Firecracker' }, about: { tr: 'Bayram çocuğunun gururu. Zararı kulağa.', en: 'Pride of every holiday. Harms nothing but ears.' },
    kind: 'thrown', damage: 3, range: 30, rate: 60, magazine: 5, spread: 1, price: 120, prop: 'grenade', projectile: { speed: 15, gravity: 1, effect: 'noise', radius: 2.2, fuse: 1.6 }, oneHanded: true,
  },
  {
    id: 'molotov', name: { tr: 'Molotof', en: 'Molotov' }, about: { tr: 'Gazoz şişesi, kötü niyet.', en: 'A lemonade bottle with bad intentions.' },
    kind: 'thrown', damage: 14, range: 32, rate: 45, magazine: 5, spread: 1, price: 900, prop: 'molotov', projectile: { speed: 16, gravity: 1, effect: 'fire', radius: 3.2 }, oneHanded: true,
  },
] satisfies WeaponDef[];
