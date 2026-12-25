/** One byte per square metre: what it is for somebody on foot, how much room is around, what stands there. */
export const CELL = { blocked: 0, pave: 1, green: 2, road: 3, zebra: 4, edge: 5, plaza: 6, yard: 7 } as const;
export type CellKind = (typeof CELL)[keyof typeof CELL];

/** Metres to the next wall or water, 0..7, in bits 3-5. */
export const CLUTTER = 64;
export const DECK = 128;

export const kindOf = (cell: number): CellKind => (cell & 7) as CellKind;
export const roomOf = (cell: number): number => (cell >> 3) & 7;
/** Where cars drive: only to be crossed. `edge` is the side of a lane without pavement, there people walk. */
export const isRoad = (cell: number): boolean => {
  const k = cell & 7;
  return k === CELL.road || k === CELL.zebra;
};
export const isFoot = (cell: number): boolean => (cell & 7) !== 0 && !isRoad(cell);

/** Numbers per 64 m square in `FootGrid.squares`. */
export const SQUARE = 64, SQUARES = 8, COUNTS = 6;
export const COUNT = { pave: 0, plaza: 1, green: 2, edge: 3, water: 4, road: 5 } as const;
