/** Which lamps deserve one of the few real lights. Pure logic, no three.js. */

export interface Candidate {
  readonly position: { x: number; y: number; z: number };
  readonly intensity: number;
  readonly range: number;
  readonly slot: number;
  burning(night: number): number;
}

export interface Eye {
  x: number;
  y: number;
  z: number;
  /** Unit view direction. */
  dx: number;
  dy: number;
  dz: number;
}

/** A lamp that already is a real light must be clearly beaten before it loses its place; otherwise lights would flicker. */
const LOYALTY = 1.45;
/** Beyond this distance the lit patch of a lamp of 100 candela is too small to pay for. */
const REACH = 95;

/** 0 = not needed. Grows with strength and nearness; lamps whose light cannot be in the picture get nothing. */
export function lampScore(lamp: Candidate, eye: Eye, night: number): number {
  const burning = lamp.burning(night);
  if (burning <= 0 || lamp.intensity <= 0) return 0;
  const x = lamp.position.x - eye.x, y = lamp.position.y - eye.y, z = lamp.position.z - eye.z;
  const d2 = x * x + y * y + z * z, reach = lampReach(lamp);
  if (d2 > reach * reach) return 0;
  const ahead = x * eye.dx + y * eye.dy + z * eye.dz;
  if (ahead < -lamp.range) return 0;
  const facing = ahead > 0 ? 1 : 1 + ahead / (lamp.range + 1e-3);
  // The range stands for the size of the lit patch: a weak bedside lamp in the room beats a street lamp far outside.
  const size = lamp.range * 0.3;
  return (burning * lamp.intensity * (0.25 + 0.75 * facing) * (lamp.slot >= 0 ? LOYALTY : 1)) / (d2 + size * size + 0.5);
}

export function lampReach(lamp: { intensity: number; range: number }): number {
  return lamp.range + REACH * Math.min(3, Math.sqrt(lamp.intensity / 100));
}

/** Strength 1 near by, fading to 0 before the lamp is dropped for its distance. */
export function distanceFade(distance: number, reach: number): number {
  const t = Math.min(1, Math.max(0, (reach - distance) / (reach * 0.3)));
  return t * t * (3 - 2 * t);
}

/** Keeps the best `size` of everything that is offered (a small heap whose root is the weakest member). */
export class BestOf<T> {
  readonly items: T[] = [];
  readonly #scores: number[] = [];
  size: number;

  constructor(size: number) {
    this.size = size;
  }

  clear(): void {
    this.items.length = this.#scores.length = 0;
  }

  offer(item: T, score: number): void {
    const { items } = this, scores = this.#scores;
    let i = items.length;
    if (i < this.size) {
      items.push(item);
      scores.push(score);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (scores[parent]! <= scores[i]!) break;
        this.#swap(i, parent);
        i = parent;
      }
      return;
    }
    if (this.size === 0 || score <= scores[0]!) return;
    items[0] = item;
    scores[0] = score;
    for (i = 0; ;) {
      const left = 2 * i + 1, right = left + 1;
      let low = i;
      if (left < items.length && scores[left]! < scores[low]!) low = left;
      if (right < items.length && scores[right]! < scores[low]!) low = right;
      if (low === i) return;
      this.#swap(i, low);
      i = low;
    }
  }

  #swap(a: number, b: number): void {
    const { items } = this, s = this.#scores;
    [items[a], items[b]] = [items[b]!, items[a]!];
    [s[a], s[b]] = [s[b]!, s[a]!];
  }
}

/** Metres at which a headlight gives what its candela say, and how fast it fades. A real beam is shaped by its reflector. */
const BEAM_AT = 16, BEAM_DECAY = 0.9;
/** The same for a floodlight that shines up a wall, as a share of its range. */
const FLOOD_AT = 0.4, FLOOD_DECAY = 1;

export interface Falloff {
  decay: number;
  gain: number;
}

/**
 * Lamps with a reflector do not follow the square law from their glass on.
 * A long, nearly level spot is a headlight: the car in front would get forty times the light of the road ahead and burn
 * out to white. A spot that looks up is a floodlight: its reflector throws most of the light to the top of the wall, or
 * the stone at its foot would be white and the cornice dark. Both match the square law at one distance.
 */
export function falloff(direction: Readonly<{ y: number }> | null, range: number, into: Falloff = { decay: 2, gain: 1 }): Falloff {
  into.decay = 2;
  into.gain = 1;
  if (direction && direction.y > 0.35) {
    into.decay = FLOOD_DECAY;
    into.gain = (range * FLOOD_AT) ** (FLOOD_DECAY - 2);
  } else if (direction && Math.abs(direction.y) < 0.2 && range >= 40) {
    into.decay = BEAM_DECAY;
    into.gain = BEAM_AT ** (BEAM_DECAY - 2);
  }
  return into;
}
