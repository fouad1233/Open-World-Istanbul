/** Evenings of the week with a match: Wednesday, Saturday, Sunday (game day 0 is a Monday). */
export const matchDay = (day: number): boolean => [2, 5, 6].includes(day % 7);
