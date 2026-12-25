/** Entries of a person's palette row. Vertices carry the slot number, colours come from the row, so a crowd shares geometry. */
export const SLOTS = [
  'skin', 'hair', 'top', 'accent', 'bottom', 'shoes', 'hat', 'pack', 'inner', 'leather', 'metal', 'iris', 'sole', 'frame', 'reflective', 'brow',
] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_COUNT = SLOTS.length;
/** A vertex with this slot number brings its own colour: things in the hands of a crowd. */
export const OWN_COLOR = 31;
