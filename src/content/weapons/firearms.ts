import type { WeaponDef } from '@contracts';
import '@contracts/ext/combat.ts';

/** `spread` in degrees from the hip; aiming, crouching and standing still make it smaller. Invented names, no real makes. */
export default [
  {
    id: 'kirlangic', name: { tr: 'Kırlangıç 9', en: 'Kırlangıç 9' }, about: { tr: 'Küçük, hafif, çekmecede durur.', en: 'Small, light, lives in a drawer.' },
    kind: 'pistol', damage: 26, range: 55, rate: 330, magazine: 13, spread: 2.4, price: 9500, prop: 'pistol', reload: 1.4, recoil: 0.9, falloff: 0.45, oneHanded: true,
  },
  {
    id: 'komiser', name: { tr: 'Komiser .45', en: 'Komiser .45' }, about: { tr: 'Yedi mermi, yedi nasihat.', en: 'Seven rounds, seven pieces of advice.' },
    kind: 'pistol', damage: 46, range: 60, rate: 190, magazine: 7, spread: 2.1, price: 21000, prop: 'pistol', reload: 1.7, recoil: 2.2, falloff: 0.5, oneHanded: true,
  },
  {
    id: 'esekarisi', name: { tr: 'Eşekarısı', en: 'Eşekarısı' }, about: { tr: 'Vızır vızır. İlk beş mermisi doğru gider.', en: 'Buzzes like its name: the hornet. The first five rounds go straight.' },
    kind: 'smg', damage: 17, range: 45, rate: 780, magazine: 32, spread: 3.6, price: 34000, prop: 'smg', automatic: true, reload: 1.9, recoil: 0.55, falloff: 0.4, oneHanded: true,
  },
  {
    id: 'cifteli', name: { tr: 'Yaban Domuzu', en: 'Yaban Domuzu' }, about: { tr: 'Pompalı. Yakında duvar, uzakta serpinti.', en: 'Pump action, “the wild boar”. A wall up close, a drizzle far away.' },
    kind: 'shotgun', damage: 14, range: 26, rate: 72, magazine: 6, spread: 4.6, price: 17500, prop: 'shotgun', pellets: 9, reload: 2.7, recoil: 3.4, falloff: 0.15,
  },
  {
    id: 'poyraz', name: { tr: 'Poyraz 5', en: 'Poyraz 5' }, about: { tr: 'Kuzeyden eser, çok uzağa eser.', en: 'Named after the north wind, and it carries as far.' },
    kind: 'rifle', damage: 32, range: 130, rate: 620, magazine: 30, spread: 2.8, price: 62000, prop: 'rifle', automatic: true, reload: 2.2, recoil: 0.95, falloff: 0.65,
  },
  {
    id: 'sahin', name: { tr: 'Şahin Dürbünlü', en: 'Şahin hunting rifle' }, about: { tr: 'Tek mermi, tek nefes.', en: 'One round, one breath.' },
    kind: 'rifle', damage: 110, range: 320, rate: 42, magazine: 5, spread: 0.6, price: 48000, prop: 'sniper-rifle', reload: 2.9, recoil: 4.2, falloff: 0.85,
  },
  {
    id: 'ramazan-topu', name: { tr: 'Ramazan Topu', en: 'Ramazan Cannon' }, about: { tr: 'İftar vaktini bütün semte duyurur.', en: 'Tells the whole district that the fast is over.' },
    kind: 'launcher', damage: 420, range: 180, rate: 24, magazine: 1, spread: 0.8, price: 145000, prop: 'launcher', reload: 3.1, recoil: 5, projectile: { speed: 48, gravity: 0.08, effect: 'blast', radius: 8 },
  },
] satisfies WeaponDef[];
