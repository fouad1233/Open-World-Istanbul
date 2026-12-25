import type { Vec3 } from '@contracts';
import { type Deck, deckLine } from '@kit/bridges/index.ts';

/**
 * Middle line of the bridge deck in the map (ways 5169873 and 4885624 with both sidewalks), from Eminönü to Karaköy: x east, z south of the
 * origin in the middle of the lifting span, y = top of the deck at its edges above the sea. The landmark has `headingDeg` 0 and `y` 0.
 */
export const AXIS: readonly Vec3[] = [
  [-106.7, 3.35, 199.3], [-101.4, 3.45, 188.5], [-95.7, 3.49, 177.9], [-89.1, 3.53, 165.6], [-81.6, 3.69, 151.5], [-74.3, 3.92, 138.3], [-67.1, 4.20, 125.2], [-59.8, 4.53, 112.1],
  [-52.8, 4.85, 98.8], [-45.7, 5.14, 85.6], [-38.7, 5.36, 72.3], [-31.6, 5.55, 59.1], [-26.0, 5.63, 48.5], [-16.1, 5.85, 30.0], [-10.4, 5.95, 19.4], [0, 6.04, 0], [8.6, 6.04, -15.8],
  [18.0, 5.92, -33.5], [27.7, 5.73, -51.0], [35.1, 5.65, -64.0], [42.5, 5.50, -77.1], [49.9, 5.31, -90.1], [57.3, 5.07, -103.2], [64.6, 4.75, -116.2], [72.0, 4.39, -129.3],
  [79.4, 4.03, -142.3], [86.8, 3.64, -155.4], [94.2, 3.26, -168.5], [101.6, 2.90, -181.5], [109.0, 2.59, -194.6], [115.4, 2.37, -205.9],
];

export const WIDTH = 42;
export const HALF = WIDTH / 2;
/** Floor of the restaurants and boardwalks above the sea, level with the quays. */
export const FLOOR = 1.3;

export const road: Deck = deckLine(AXIS, WIDTH);

/** Stations count from the first point of the axis in Eminönü, metres. */
export const GATE = { from: 190.7, to: 264.5 } as const;
export const TOWER = 4.5;

/** Openings in the parapet of the map with a landing in front: station, side (1 = Marmara, east), height, way down along the road. */
export const STAIRS = [
  { s: 181.3, side: 1, y: 4.5, run: -1 }, { s: 177.5, side: -1, y: 4.3, run: -1 },
  { s: 278, side: 1, y: 4.35, run: 1 }, { s: 273.1, side: -1, y: 4.85, run: 1 },
] as const;

/** Rows of restaurants; between them and the towers a passage crosses below the road. */
export const ROWS = [{ from: 120, to: 168, rooms: 8 }, { from: 280, to: 348, rooms: 11 }] as const;
/** Restaurant floor from the outer end of the rows to the machine rooms of the lifting span. */
export const WINGS = [{ from: 117, to: GATE.from - 9 }, { from: GATE.to + 9, to: 351 }] as const;

/** Boardwalks outside the deck from the restaurants to the four quays. */
export const BOARDWALKS = [
  { from: 5, to: 121, side: 1 }, { from: -3, to: 121, side: -1 },
  { from: 347, to: 466, side: 1 }, { from: 347, to: 449, side: -1 },
] as const;

/** The same line at one height: `reach` metres longer at both ends than the road. */
export function levelDeck(y: number, reach = 12): Deck {
  const points = [road.at(-reach), ...AXIS, road.at(road.length + reach)];
  return deckLine(points.map(([x, , z]) => [x, y, z] as const), WIDTH);
}
