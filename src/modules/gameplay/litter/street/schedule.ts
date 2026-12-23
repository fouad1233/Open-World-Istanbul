/** Rubbish goes out in the evening and is gone when the lorries have passed in the night. Hours of the day. */
const FIRST_OUT = 19, LAST_OUT = 22.5, FIRST_GONE = 0.5, LAST_GONE = 3;

/** Is the rubbish of this door on the street? `when` 0..1 is its own habit, `round` 0..1 its place in the tour of the lorry. */
export function bagsOut(hour: number, when: number, round: number): boolean {
  if (hour >= 12) return hour >= FIRST_OUT + when * (LAST_OUT - FIRST_OUT);
  return hour < FIRST_GONE + round * (LAST_GONE - FIRST_GONE);
}

/** Evening number: after midnight it is still the evening before. */
export const eveningOf = (day: number, hour: number): number => (hour < 12 ? day - 1 : day);
