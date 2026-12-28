import type { LocalText } from '@contracts';
import type { SpotPlace, WorldSpot } from '@contracts/ext/spots.ts';

/** What a spot offers to the player. */
export interface Offer {
  prompt: LocalText;
  /** Metres to the spot. */
  reach: number;
}

const SIT: LocalText = { tr: 'Otur', en: 'Sit down' };
const has = (spot: WorldSpot, tag: string): boolean => spot.tags?.includes(tag) ?? false;

/** Null for spots that are not for resting: bins, counters, places in a queue. */
export function offerOf(spot: WorldSpot): Offer | null {
  switch (spot.kind) {
    case 'seat':
      if (has(spot, 'quay')) return { prompt: { tr: 'Rıhtıma otur', en: 'Sit on the quay' }, reach: 1.5 };
      if (has(spot, 'wall')) return { prompt: { tr: 'Duvara otur', en: 'Sit on the wall' }, reach: 1.4 };
      if (has(spot, 'steps')) return { prompt: { tr: 'Basamağa otur', en: 'Sit on the steps' }, reach: 1.3 };
      if (tableOf(spot)) return { prompt: { tr: 'Masaya otur', en: 'Sit at the table' }, reach: 1.4 };
      return { prompt: SIT, reach: 1.4 };
    case 'lean':
      return { prompt: { tr: 'Yaslan', en: 'Lean' }, reach: 1.2 };
    case 'bed':
      return { prompt: { tr: 'Uzan, biraz uyu', en: 'Lie down and sleep' }, reach: 1.7 };
    case 'photo':
      return { prompt: { tr: 'Hatıra fotoğrafı çek', en: 'Take a souvenir photo' }, reach: 1.8 };
    default:
      return null;
  }
}

/** Tags that say what a seat looks like; every other tag of a seat with a table is the id of its shop. */
const PLAIN = new Set(['seat', 'bench', 'chair', 'stool', 'quay', 'wall', 'steps', 'edge', 'ferry', 'tram', 'bus', 'tram-stop', 'bus-stop', 'park', 'home', 'table', 'rail', 'sofa', 'deck', 'outdoor', 'indoor', 'interior', 'waiting',
  'transit', 'transit-stop', 'metro', 'funicular', 'cable-car', 'historic']);

/** Rooms whose guests are served. Seats inside carry `interior` and the id of the room, at home and in the police station too. */
const SERVES = /tea|cafe|eatery|restaurant|meyhane|nargile|patisserie/;

/** Who serves here: a shop id, `cafe`, or null on a park bench. */
export function tableOf(spot: WorldSpot): string | null {
  if (spot.kind !== 'seat') return null;
  if (has(spot, 'cafe')) return spot.tags!.find((t) => t !== 'cafe' && !PLAIN.has(t)) ?? 'cafe';
  if (has(spot, 'interior')) return spot.tags!.find((t) => SERVES.test(t)) ?? null;
  return spot.tags?.find((t) => !PLAIN.has(t)) ?? (spot.pose === 'sit-tea' ? 'cafe' : null);
}

/** Doors, goods and people come before a place to sit. Only a chair at a table one stands right at is meant as much as the door of its café behind it. */
export const offerPriority = (spot: WorldSpot, distance: number): number => (distance < 1 && tableOf(spot) ? 0 : -1);

/** Seats without a back are reached from every side; into a bench nobody climbs from behind. */
export function openAllRound(spot: WorldSpot): boolean {
  return spot.kind !== 'seat' || has(spot, 'edge') || has(spot, 'stool');
}

/** Player at (x, z) in the frame of the seat: `side` + = right, `front` + = where the seated person looks. */
export function inSeatFrame(place: SpotPlace, x: number, z: number): { side: number; front: number } {
  const dx = x - place.x, dz = z - place.z, s = Math.sin(place.yaw), c = Math.cos(place.yaw);
  return { side: dx * c - dz * s, front: -dx * s - dz * c };
}

/** False when a backrest is between the player and the seat. */
export function reachable(spot: WorldSpot, place: SpotPlace, x: number, z: number): boolean {
  if (openAllRound(spot)) return true;
  const { side, front } = inSeatFrame(place, x, z);
  return front > -0.25 || Math.abs(side) > 0.9;
}
