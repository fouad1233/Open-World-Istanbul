import type { LocalText } from '@contracts';
import type { Person } from '../body/person.ts';
import type { Street } from '../mind/street.ts';

/** `src/modules/gameplay/npcs/talk/packs/<name>.ts`, default export: lines by occasion. */
export type LinePack = Readonly<Record<string, readonly Line[]>>;

export interface Line extends LocalText {
  /** Only people with one of these tags; `!tag` = without it. */
  who?: string;
  /** Hours of the day. */
  hours?: readonly [number, number];
  when?: 'rain' | 'cold' | 'hot' | 'weekend' | 'night';
}

/** Seconds during which nobody in the city says the same thing twice. */
const HOUR = 3600;
/** What has to be said even if it has been said: warnings, cries, prices. Then the oldest one comes again. */
const URGENT = new Set(['bump', 'scared', 'angry', 'hurt', 'mercy', 'sell', 'car', 'police-call', 'greet']);
const PACKS = import.meta.glob<LinePack>('./packs/*.ts', { eager: true, import: 'default' });

/** All lines of the city and the memory of which one was heard when. */
export class LineBook {
  readonly #lines = new Map<string, Line[]>();
  readonly #heard = new Map<string, number>();

  constructor(packs: Iterable<LinePack> = Object.values(PACKS)) {
    for (const pack of packs) for (const [when, lines] of Object.entries(pack)) this.#lines.set(when, [...(this.#lines.get(when) ?? []), ...lines]);
  }

  count(when?: string): number {
    if (when) return this.#lines.get(when)?.length ?? 0;
    return [...this.#lines.values()].reduce((n, l) => n + l.length, 0);
  }

  pick(p: Person, when: string, s: Pick<Street, 'now' | 'hour' | 'weekday' | 'rain'> & { month?: number }): LocalText | null {
    const own = p.kin.lines.filter((l) => l.when === when), common = this.#lines.get(when) ?? [], fits = (l: Line): boolean => {
      if (l.who && !l.who.split(' ').some((t) => (t.startsWith('!') ? !p.tags.has(t.slice(1)) : p.tags.has(t)))) return false;
      if (l.hours && !(l.hours[0] < l.hours[1] ? s.hour >= l.hours[0] && s.hour < l.hours[1] : s.hour >= l.hours[0] || s.hour < l.hours[1])) return false;
      const month = s.month ?? 6;
      return l.when === undefined || (l.when === 'rain' ? s.rain > 0.2 : l.when === 'cold' ? month < 3 || month > 11 : l.when === 'hot' ? month > 5 && month < 9 && s.hour > 10 && s.hour < 19 : l.when === 'night' ? s.hour > 21 || s.hour < 5 : s.weekday === 0 || s.weekday === 6);
    };
    let best: LocalText | null = null, count = 0, oldest: LocalText | null = null, since = Infinity;
    for (const list of [own, common] as ReadonlyArray<readonly Line[]>) for (const l of list) {
      if (!fits(l)) continue;
      const heard = this.#heard.get(l.tr) ?? -Infinity;
      if (s.now - heard >= HOUR) {
        if (p.rng.next() * ++count < 1) best = l;
      } else if (heard < since) [oldest, since] = [l, heard];
    }
    const line = best ?? (URGENT.has(when) && s.now - since > 20 ? oldest : null);
    if (line) this.#heard.set(line.tr, s.now);
    return line && { tr: line.tr, en: line.en };
  }

  /** The next of a list that nobody has heard for an hour; for jokes and stories. */
  fresh<T extends { tr: string }>(list: readonly T[], now: number, random: () => number): T {
    const free = list.filter((l) => now - (this.#heard.get(l.tr) ?? -Infinity) >= HOUR), pool = free.length ? free : [...list].sort((a, b) => (this.#heard.get(a.tr) ?? 0) - (this.#heard.get(b.tr) ?? 0)).slice(0, 1), one = pool[Math.floor(random() * pool.length)]!;
    this.#heard.set(one.tr, now);
    return one;
  }
}
