/** Seed of a building from its OSM id (relations are negative). */
export function seedOf(osm: number): number {
  const low = Math.abs(osm) % 4294967296, high = Math.floor(Math.abs(osm) / 4294967296);
  return mix((low ^ Math.imul(high + (osm < 0 ? 77 : 1), 0x9e3779b1)) >>> 0);
}

function mix(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Random number 0..1 for one question (`salt`) about one building. The order of the questions does not matter. */
export const roll = (seed: number, salt: number): number => mix((seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0) / 4294967296;

export const between = (seed: number, salt: number, min: number, max: number): number => min + (max - min) * roll(seed, salt);

export const choose = <T>(seed: number, salt: number, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(roll(seed, salt) * list.length))];

export function weighted<K extends string>(seed: number, salt: number, weights: Partial<Record<K, number>>): K {
  let sum = 0;
  for (const k in weights) sum += weights[k] ?? 0;
  let r = roll(seed, salt) * sum, last = '' as K;
  for (const k in weights) {
    if (!weights[k]) continue;
    last = k;
    r -= weights[k]!;
    if (r <= 0) break;
  }
  return last;
}

export const rgb = (hex: string): number => parseInt(hex.slice(1), 16);

/** Same colour, lighter or darker (`k` around 1), with a slight push of warmth (-1..1). */
export function shade(color: number, k: number, warmth = 0): number {
  const c = (v: number, w: number): number => Math.min(255, Math.max(0, Math.round(v * k + w * 9)));
  return (c(color >> 16, warmth) << 16) | (c((color >> 8) & 255, 0) << 8) | c(color & 255, -warmth);
}
