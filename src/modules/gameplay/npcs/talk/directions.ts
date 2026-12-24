import type { GameContext, LocalText } from '@contracts';
import { angleDelta } from '@core';

export interface Goal { name: LocalText; types?: readonly string[]; place?: 'landmark' }

export const GOALS: readonly Goal[] = [
  { name: { tr: 'Eczane', en: 'A pharmacy' }, types: ['amenity.pharmacy'] },
  { name: { tr: 'Çay içecek bir yer', en: 'Somewhere for tea' }, types: ['amenity.cafe', 'shop.tea'] },
  { name: { tr: 'Durak', en: 'A stop' }, types: ['railway.tram_stop', 'highway.bus_stop', 'railway.station', 'amenity.ferry_terminal'] },
  { name: { tr: 'Bankamatik', en: 'A cash machine' }, types: ['amenity.atm', 'amenity.bank'] },
  { name: { tr: 'Gezilecek bir yer', en: 'A sight worth seeing' }, place: 'landmark' },
];

export interface Found { x: number; z: number; name: LocalText | null; distance: number }

export function findGoal(ctx: GameContext, goal: Goal, x: number, z: number): Found | null {
  const world = ctx.services.get('world');
  let best: Found | null = null;
  const offer = (px: number, pz: number, name: LocalText | null): void => {
    const distance = Math.hypot(px - x, pz - z);
    if (distance > 25 && (!best || distance < best.distance)) best = { x: px, z: pz, name, distance };
  };
  if (goal.place) for (const d of world.districts.values()) for (const l of d.landmarks) {
    const at = world.toLocal(l.at);
    if (Math.hypot(at.x - x, at.z - z) < 2500) offer(at.x, at.z, l.name);
  }
  else for (const p of world.poisNear(x, z, 600, goal.types)) offer(p.x, p.z, null);
  return best;
}

/** Said while pointing, seen from where the player stands: `iki yüz metre ileride, sağda`. */
export function describe(f: Found, x: number, z: number, yaw: number, luck: number): LocalText {
  const turn = angleDelta(yaw, Math.atan2(x - f.x, z - f.z)), a = Math.abs(turn), side = turn > 0 ? { tr: 'sol', en: 'left' } : { tr: 'sağ', en: 'right' };
  const m = Math.max(50, Math.round(f.distance / 50) * 50), minutes = Math.max(1, Math.round(f.distance / 75)), it = f.name ?? { tr: 'Orası', en: 'It' };
  const how = a < 0.5 ? { tr: 'dümdüz git', en: 'go straight ahead' } : a > 2.5 ? { tr: 'geri dön, geldiğin yoldan yürü', en: 'turn round and walk back the way you came' } : a < 1.2 ? { tr: `düz git, hafif ${side.tr}da kalacak`, en: `go on, it will be slightly to the ${side.en}` } : { tr: `${side.tr}a dön`, en: `turn ${side.en}` };
  const far = luck < 0.5 ? { tr: `${m} metre ya var ya yok`, en: `about ${m} metres` } : { tr: `yürüyerek ${minutes} dakika`, en: `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} on foot` };
  return { tr: `${it.tr} mı? Şöyle ${how.tr}. ${far.tr[0]!.toUpperCase()}${far.tr.slice(1)}. Haritana da işaretledim.`.replace('Orası mı?', 'Hah, biliyorum.'), en: `${f.name ? `${it.en}? ` : 'I know one. '}You ${how.en}. It’s ${far.en}. I’ve marked it on your map.` };
}
