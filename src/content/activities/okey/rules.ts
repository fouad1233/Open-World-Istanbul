/** Okey with 106 tiles: four colours, 1..13 twice, two false okeys. Pure data. */
import type { Rng } from '@contracts';

/** 0..103 = two sets of 52, 104 and 105 = false okeys. */
export type Tile = number;
export const FALSE_OKEY = 104;

export interface Face { color: number; n: number }

/** What the tile shows. False okeys show no number. */
export function face(t: Tile): Face | null {
  return t >= FALSE_OKEY ? null : { color: Math.floor((t % 52) / 13), n: (t % 13) + 1 };
}

/** The tile after the indicator is the okey: it stands for everything. */
export function okeyOf(indicator: Tile): Face {
  const { color, n } = face(indicator)!;
  return { color, n: (n % 13) + 1 };
}

export function isOkey(t: Tile, okey: Face): boolean {
  const f = face(t);
  return !!f && f.color === okey.color && f.n === okey.n;
}

/** What the tile counts as: null = anything. A false okey is the plain tile whose place the okey has left. */
export function worth(t: Tile, okey: Face): Face | null {
  return isOkey(t, okey) ? null : (face(t) ?? okey);
}

export interface Cover {
  /** Tiles in groups. */
  covered: number;
  groups: Tile[][];
}

/** Best way to put tiles into runs of one colour (12-13-1 allowed) and sets of one number, three or more each. */
export function arrange(hand: readonly Tile[], okey: Face): Cover {
  const stock = new Map<number, Tile[]>(), wild: Tile[] = [];
  for (const t of hand) {
    const f = worth(t, okey);
    if (!f) wild.push(t);
    else {
      const key = f.color * 13 + f.n - 1, list = stock.get(key);
      if (list) list.push(t);
      else stock.set(key, [t]);
    }
  }
  const counts = new Uint8Array(52);
  for (const [k, l] of stock) counts[k] = l.length;
  type Group = number[];
  const known = new Map<string, { n: number; groups: Group[] }>();
  /** Groups hold keys; -1 = an okey. */
  const best = (from: number, jokers: number): { n: number; groups: Group[] } => {
    let first = from;
    while (first < 52 && !counts[first]) first++;
    if (first === 52) return { n: 0, groups: [] };
    const id = `${first} ${jokers} ${counts.join('')}`, old = known.get(id);
    if (old) return old;
    // Leave it out.
    counts[first]!--;
    let top = best(first, jokers);
    counts[first]!++;
    const color = Math.floor(first / 13), n = (first % 13) + 1;
    const attempt = (keys: number[]): void => {
      const group: Group = [];
      let used = 0;
      for (const k of keys) {
        if (counts[k]! > 0 && !group.includes(k)) group.push(k);
        else {
          group.push(-1);
          used++;
        }
      }
      if (used > jokers || !group.includes(first)) return;
      for (const k of group) if (k >= 0) counts[k]!--;
      const rest = best(first, jokers - used), total = rest.n + group.length;
      for (const k of group) if (k >= 0) counts[k]!++;
      if (total > top.n) top = { n: total, groups: [group, ...rest.groups] };
    };
    const at = (m: number): number => color * 13 + ((m - 1) % 13);
    for (let length = 3; length <= 5; length++) {
      for (let s = Math.max(1, n - 2); s <= n; s++) if (s + length - 1 <= 14) attempt(Array.from({ length }, (_, i) => at(s + i)));
      // A one at the end of 12-13-1.
      if (n === 1) attempt(Array.from({ length }, (_, i) => at(14 - length + 1 + i)));
    }
    const same = [0, 1, 2, 3].map((c) => c * 13 + n - 1);
    attempt(same);
    for (const out of same) attempt(same.filter((k) => k !== out));
    known.set(id, top);
    return top;
  };
  const found = best(0, wild.length), take = new Map([...stock].map(([k, l]) => [k, [...l]]));
  return { covered: found.n, groups: found.groups.map((g) => g.map((k) => (k < 0 ? wild.pop()! : take.get(k)!.pop()!))) };
}

/** Number of pairs; an okey makes a pair with anything. */
export function pairs(hand: readonly Tile[], okey: Face): number {
  const counts = new Map<number, number>();
  let wild = 0;
  for (const t of hand) {
    const f = worth(t, okey);
    if (!f) wild++;
    else counts.set(f.color * 13 + f.n, (counts.get(f.color * 13 + f.n) ?? 0) + 1);
  }
  let two = 0, one = 0;
  for (const n of counts.values()) {
    two += Math.floor(n / 2);
    one += n % 2;
  }
  return two + Math.min(one, wild) + Math.floor(Math.max(0, wild - one) / 2);
}

/** 14 tiles: all in groups, or seven pairs. */
export function finished(hand: readonly Tile[], okey: Face): 'groups' | 'pairs' | null {
  if (hand.length !== 14) return null;
  if (pairs(hand, okey) === 7) return 'pairs';
  return arrange(hand, okey).covered === 14 ? 'groups' : null;
}

/** How close a hand is; for the computer and for sorting. */
export function promise(hand: readonly Tile[], okey: Face): number {
  let links = 0;
  const faces = hand.map((t) => worth(t, okey));
  for (let i = 0; i < faces.length; i++) for (let k = i + 1; k < faces.length; k++) {
    const a = faces[i], b = faces[k];
    if (!a || !b) continue;
    const d = Math.abs(a.n - b.n);
    if (a.color === b.color ? d === 1 || d === 12 : d === 0) links += 1;
    else if (a.color === b.color && d === 2) links += 0.6;
  }
  return arrange(hand, okey).covered * 10 + links + faces.filter((f) => !f).length * 25;
}

/** The tile whose loss hurts least; `finish` when the other fourteen win. */
export function chooseDiscard(hand: readonly Tile[], okey: Face): { tile: Tile; finish: boolean } {
  let best = hand[0]!, value = -Infinity;
  for (const t of hand) {
    const rest = hand.filter((x) => x !== t);
    if (finished(rest, okey)) return { tile: t, finish: true };
    const v = promise(rest, okey) + (isOkey(t, okey) ? -100 : 0);
    if (v > value) [best, value] = [t, v];
  }
  return { tile: best, finish: false };
}

/** The computer takes the thrown tile only when it completes something. */
export function wants(hand: readonly Tile[], thrown: Tile, okey: Face): boolean {
  return isOkey(thrown, okey) || arrange([...hand, thrown], okey).covered > arrange(hand, okey).covered;
}

export interface Deal { indicator: Tile; okey: Face; hands: Tile[][]; deck: Tile[] }

/** Seat `starter` has fifteen tiles, the others fourteen. */
export function deal(rng: Rng, starter: number): Deal {
  const deck = Array.from({ length: 106 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const k = rng.int(0, i);
    [deck[i], deck[k]] = [deck[k]!, deck[i]!];
  }
  const at = deck.findIndex((t) => t < FALSE_OKEY), [indicator] = deck.splice(at, 1) as [Tile];
  const hands = [0, 1, 2, 3].map((seat) => deck.splice(0, seat === starter ? 15 : 14));
  return { indicator, okey: okeyOf(indicator), hands, deck };
}

/** Order on the rack: groups first, then the rest by colour and number. */
export function sorted(hand: readonly Tile[], okey: Face): Tile[][] {
  const { groups } = arrange(hand, okey), inside = new Set(groups.flat());
  const rest = hand.filter((t) => !inside.has(t)), rank = (t: Tile): number => {
    const f = worth(t, okey);
    return f ? f.color * 13 + f.n : 99;
  };
  return [...groups, rest.sort((a, b) => rank(a) - rank(b))].filter((g) => g.length);
}
