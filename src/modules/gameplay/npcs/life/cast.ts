import type { CharacterArchetype, CharacterLook, CharacterService, Rng, Weighted } from '@contracts';
import { SeededRng } from '@core';
import { citizen, clothColor, quietColor } from '@kit/person/wardrobe.ts';
import type { Person } from '../body/person.ts';
import type { Moment, PlaceInfo } from './density.ts';

/** Kinds of people the city needs, with somebody who stands in while `content/characters` has no such folder. */
interface Understudy { as: string; name: { tr: string; en: string }; look?: (rng: SeededRng) => CharacterLook; walk?: number; courage?: number; carries?: string; activities?: Weighted; tags?: readonly string[] }
const man = (age: CharacterLook['age'], change?: (l: CharacterLook, r: SeededRng) => void) => (rng: SeededRng): CharacterLook => {
  const l = citizen(rng, { sex: 'male', age });
  change?.(l, rng);
  return l;
};
const SEATED = { sit: 5, tea: 5, stand: 2, walk: 3, talk: 2 };
const UNDERSTUDIES: Readonly<Record<string, Understudy>> = {
  'elder-man': { as: 'local-man', name: { tr: 'Amca', en: 'Old man' }, look: man('elder', (l, r) => { if (r.chance(0.5)) l.hat = { style: 'flat-cap', color: quietColor(r) }; }), walk: 1, activities: SEATED },
  'elder-woman': { as: 'local-woman', name: { tr: 'Teyze', en: 'Old woman' }, look: (r) => citizen(r, { sex: 'female', age: 'elder' }), walk: 0.95, activities: SEATED },
  child: { as: 'student', name: { tr: 'Çocuk', en: 'Child' }, look: (r) => citizen(r, { age: 'child' }), walk: 1.35, courage: 0.1, activities: { walk: 5, stand: 1 }, tags: ['kid'] },
  'office-worker': { as: 'local-man', name: { tr: 'Beyaz yakalı', en: 'Office worker' }, look: (r) => { const l = citizen(r, { age: 'adult' }); l.top = { style: 'suit', color: r.pick(['#23262e', '#2f3a4c', '#4a4c52', '#5b5148']), accent: '#f0ede6' }; l.bottom = { style: l.sex === 'female' && r.chance(0.4) ? 'skirt' : 'trousers', color: l.top.color }; return l; }, walk: 1.45, activities: { walk: 7, phone: 4, tea: 1 } },
  worker: { as: 'local-man', name: { tr: 'İşçi', en: 'Workman' }, look: man('adult', (l, r) => { l.top = { style: 'vest', color: r.pick(['#e06a1c', '#c8d02a']), accent: '#d8d8d0' }; if (r.chance(0.5)) l.hat = { style: 'hard-hat', color: '#e9c22e' }; }), courage: 0.6 },
  shopkeeper: { as: 'local-man', name: { tr: 'Esnaf', en: 'Shopkeeper' }, courage: 0.6, activities: { stand: 5, tea: 3 }, tags: ['seller'] },
  waiter: { as: 'local-man', name: { tr: 'Garson', en: 'Waiter' }, look: man('young', (l) => { l.top = { style: 'vest', color: '#1e1f24', accent: '#f0ede6' }; l.bottom = { style: 'trousers', color: '#1a1b1f' }; }) },
  cook: { as: 'local-man', name: { tr: 'Aşçı', en: 'Cook' }, look: man('adult', (l) => { l.top = { style: 'apron', color: '#f0eee8', accent: '#f0eee8' }; l.hat = { style: 'chef', color: '#f2efe8' }; }) },
  musician: { as: 'student', name: { tr: 'Sokak müzisyeni', en: 'Street musician' }, look: man('young', (l, r) => { l.hat = { style: 'flat-cap', color: quietColor(r) }; }), activities: { music: 1 } },
  fisherman: { as: 'local-man', name: { tr: 'Balıkçı', en: 'Angler' }, look: man('adult', (l, r) => { l.top = { style: r.chance(0.5) ? 'jacket' : 'vest', color: quietColor(r) }; if (r.chance(0.6)) l.hat = { style: r.pick(['cap', 'beanie']), color: quietColor(r) }; }), activities: { stand: 1 } },
  'tea-seller': { as: 'local-man', name: { tr: 'Çaycı', en: 'Tea man' }, carries: 'tray-teas', tags: ['seller'] },
  'street-sweeper': { as: 'local-man', name: { tr: 'Temizlik işçisi', en: 'Street sweeper' }, look: man('adult', (l) => { l.top = { style: 'vest', color: '#e06a1c', accent: '#d8d8d0' }; l.hat = { style: 'cap', color: '#e06a1c' }; }), carries: 'broom' },
  businessman: { as: 'local-man', name: { tr: 'İş insanı', en: 'Businessman' }, carries: 'briefcase' },
  jogger: { as: 'student', name: { tr: 'Koşucu', en: 'Runner' }, look: (r) => { const l = citizen(r, { age: r.chance(0.7) ? 'young' : 'adult' }); l.build *= 0.5; l.top = { style: 'tshirt', color: clothColor(r) }; l.bottom = { style: 'shorts', color: '#22252b' }; l.hair.style = l.sex === 'female' ? 'ponytail' : 'short'; delete l.backpack; return l; }, tags: ['jogger'] },
  fan: { as: 'local-man', name: { tr: 'Taraftar', en: 'Football fan' }, look: (r) => { const l = citizen(r, { sex: r.chance(0.85) ? 'male' : 'female', age: 'young' }); l.top = { style: 'jersey', color: '#c4511f', accent: '#1f2a44' }; if (r.chance(0.4)) l.hat = { style: 'beanie', color: '#c4511f' }; return l; }, courage: 0.7, tags: ['fan'] },
};
const ALIAS: Readonly<Record<string, string>> = { 'old-man': 'elder-man', 'old-woman': 'elder-woman' };

/** Mean cold of the months, 0 = t-shirt, 1 = winter coat. */
const COLD = [0.95, 0.9, 0.7, 0.4, 0.15, 0, 0, 0, 0.08, 0.35, 0.65, 0.9];
const LIGHT = new Set(['tshirt', 'shirt', 'dress', 'vest', 'hoodie', 'sweater']);

export class Cast {
  readonly #characters: CharacterService;
  readonly #made = new Map<string, CharacterArchetype>();

  constructor(characters: CharacterService) {
    this.#characters = characters;
  }

  kin(id: string): CharacterArchetype {
    const all = this.#characters.archetypes, real = all.get(id) ?? all.get(ALIAS[id] ?? '');
    if (real) return real;
    const key = ALIAS[id] ?? id, known = this.#made.get(key);
    if (known) return known;
    const u = UNDERSTUDIES[key], base = all.get(u?.as ?? 'local-man') ?? [...all.values()][0];
    if (!base) throw new Error('no archetypes: content/characters is empty');
    const made: CharacterArchetype = !u ? base : {
      ...base, id: key, name: u.name, walkSpeed: u.walk ?? base.walkSpeed, courage: u.courage ?? base.courage, activities: u.activities ?? base.activities, carries: u.carries,
      tags: [...(base.tags ?? []), ...(u.tags ?? [])], look: u.look ? (rng) => u.look!(rng as SeededRng) : base.look,
    };
    this.#made.set(key, made);
    return made;
  }

  /** Dressed for the season. */
  look(kin: CharacterArchetype, seed: number, { month = 6, snow = 0, night = 0 }: { month?: number; snow?: number; night?: number }): CharacterLook {
    const rng = new SeededRng(seed), look = kin.look(rng), cold = Math.min(1, COLD[month - 1]! + snow * 0.4 + night * 0.08), work = kin.tags?.includes('police') || kin.tags?.includes('seller') || look.top.style === 'uniform';
    if (cold > 0.1 && !work && LIGHT.has(look.top.style) && rng.chance(cold)) look.top = { style: cold > 0.6 && rng.chance(0.62) ? 'coat' : rng.chance(0.7) ? 'jacket' : 'sweater', color: rng.chance(0.75) ? quietColor(rng) : clothColor(rng) };
    if (cold > 0.3 && look.bottom.style === 'shorts') look.bottom = { style: 'jeans', color: '#3b4a63' };
    if (cold > 0.3 && look.hat?.style === 'sun-hat') look.hat = { style: 'beanie', color: clothColor(rng) };
    else if (cold > 0.6 && !work && look.hair.style !== 'headscarf' && (!look.hat || look.hat.style === 'none') && rng.chance(0.3)) look.hat = { style: 'beanie', color: quietColor(rng) };
    return look;
  }

  /** Bags and umbrellas. */
  equip(p: Person, { rain = 0 }: { rain?: number }): void {
    const { rng, tags } = p, female = tags.has('female'), kid = tags.has('child');
    p.carries = p.kin.carries ?? null;
    if (!p.carries && !kid && !tags.has('jogger') && !tags.has('police') && !tags.has('fan')) {
      const things: Weighted = female ? { none: 9, handbag: 9, 'shopping-bag': 3, 'plastic-bag': 2, 'grocery-bag': 1.5 } : { none: 16, 'plastic-bag': 2.5, 'shopping-bag': 1, briefcase: tags.has('office-worker') ? 5 : 0.3, simit: 0.6, tesbih: tags.has('elder') ? 5 : 0.6 };
      if (tags.has('visitor')) Object.assign(things, { camera: 4, suitcase: 1.5, 'water-bottle': 1 });
      const thing = rng.weighted(things);
      p.carries = thing === 'none' ? null : thing;
    }
    this.shelter(p, rain > 0.15);
  }

  /** It begins to rain: many have an umbrella, the others hurry. */
  shelter(p: Person, wet: boolean): void {
    const { rng, tags } = p;
    p.wet = wet;
    p.umbrella = wet && !p.kin.carries && !tags.has('child') && !tags.has('jogger') && !tags.has('interior') && !tags.has('scene') && rng.chance(0.62);
    if (p.task === null || p.task.id === 'stroll' || p.task.id === 'together' || p.task.id === 'errand') p.empty();
  }
}

export interface Group { kind: 'alone' | 'couple' | 'family' | 'friends' | 'patrol' | 'fans'; who: string[]; tags?: string[] }

/** Who comes round the corner next. */
export function draw(rng: Rng, place: PlaceInfo, m: Moment, district: Weighted, match: boolean): Group {
  const { hour, weekday } = m, free = weekday === 0 || weekday === 6, day = hour > 7 && hour < 20, late = hour >= 23 || hour < 5;
  const evening = hour >= 17 && hour < 23.5, leisure = place.water > 20 || place.green > 900 || place.rank === 2;
  if (match && evening && rng.chance(0.16)) return { kind: 'fans', who: Array.from({ length: rng.int(2, 5) }, () => 'fan') };
  if (rng.chance(late ? 0.05 : 0.012) || ((district['police'] ?? 0) > 0 && rng.chance(0.015))) return { kind: 'patrol', who: ['police', 'police'] };
  if (leisure && place.rank < 2 && m.rain < 0.3 && (hour < 10 && hour > 5.5 || hour > 17 && hour < 21) && rng.chance(0.14)) return { kind: 'alone', who: ['jogger'], tags: ['jogger'] };
  const mix: Weighted = {
    'local-man': late ? 7 : 5, 'local-woman': late ? 1.5 : 5, student: late ? 2.5 : 2.4, 'elder-man': day ? 1.6 : 0.3, 'elder-woman': day ? 1.3 : 0.1, tourist: day ? 0.35 : 0.2,
    'office-worker': !free && hour > 7 && hour < 20 ? 2.4 : 0.2, worker: !free && hour > 6 && hour < 19 ? 0.7 : 0.05, businessman: day && !free ? 0.3 : 0,
  };
  // Those who have a place of their own do not wander about.
  for (const [id, w] of Object.entries(district)) if (id in mix) mix[id] = mix[id]! + w! * 1.4;
  const kind = rng.weighted({ alone: leisure ? 5 : 8, couple: evening ? 3 : 1.6, friends: free || evening ? 2.6 : 1.3, family: late ? 0.05 : free || evening ? 1.6 : 0.7 });
  if (kind === 'family') return { kind, who: ['local-man', 'local-woman', 'child', ...(rng.chance(0.4) ? ['child'] : [])].slice(rng.chance(0.3) ? 1 : 0) };
  const one = rng.weighted(mix);
  if (kind === 'couple') return { kind, who: one === 'tourist' ? ['tourist', 'tourist'] : one.startsWith('elder') ? ['elder-man', 'elder-woman'] : one === 'student' ? ['student', 'student'] : ['local-man', 'local-woman'] };
  if (kind === 'friends') return { kind, who: Array.from({ length: Number(rng.weighted({ 2: 4, 3: 3, 4: 1.4 })) }, () => (rng.chance(0.75) ? one : one === 'local-man' ? 'student' : one)) };
  const hurry = !free && ((hour > 7 && hour < 9.4) || (hour > 17.3 && hour < 19)) && rng.chance(0.45);
  return { kind: 'alone', who: [one], tags: hurry || (m.rain > 0.3 && rng.chance(0.5)) ? ['hurry'] : [] };
}
