/** Two dice the way they are called over a backgammon board: Persian numbers, the higher one first. */
export type Throw = readonly [number, number];

const FIRST = ['', 'yek', 'dü', 'se', 'cihar', 'penç', 'şeş'];
const DOUBLES = ['', 'hep yek', 'dubara', 'dü se', 'dört cihar', 'dü beş', 'dü şeş'];
const SPECIAL: Readonly<Record<string, string>> = { '65': 'şeş beş', '64': 'şeş cihar', '54': 'penç-ü cihar', '53': 'penç-ü se', '32': 'se ba dü', '21': 'iki bir' };

export function callOf([a, b]: Throw): string {
  const high = Math.max(a, b), low = Math.min(a, b);
  if (high === low) return DOUBLES[high]!;
  return SPECIAL[`${high}${low}`] ?? `${FIRST[high]}-${high === 4 ? 'ı' : 'i'} ${FIRST[low]}`;
}

export type Manner = 'safe' | 'bold';

/** Points moved: a double is played twice. Who plays boldly wins more with high dice and loses the turn with a one. */
export function points([a, b]: Throw, manner: Manner): number {
  const sum = (a + b) * (a === b ? 2 : 1);
  if (manner === 'safe') return sum;
  return a === 1 || b === 1 ? 0 : Math.round(sum * 1.5);
}
