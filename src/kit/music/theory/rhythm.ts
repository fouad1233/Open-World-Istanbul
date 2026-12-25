/** Metres and rhythm cycles (usul). One character = one sixteenth; `|` and spaces are only for the eye. */
export interface Meter {
  id: string;
  /** Sixteenths in one bar. */
  steps: number;
  /** Beats as groups of sixteenths: 9/8 roman = 4 4 4 6. */
  groups: readonly number[];
}

const meter = (id: string, groups: readonly number[]): Meter => ({ id, groups, steps: groups.reduce((a, b) => a + b, 0) });

export const METERS = {
  '4/4': meter('4/4', [4, 4, 4, 4]),
  '3/4': meter('3/4', [4, 4, 4]),
  '6/8': meter('6/8', [6, 6]),
  '5/8': meter('5/8', [4, 6]),
  '7/8': meter('7/8', [6, 4, 4]),
  '7/8b': meter('7/8b', [4, 4, 6]),
  '9/8': meter('9/8', [4, 4, 4, 6]),
  '10/8': meter('10/8', [6, 4, 4, 6]),
  '8/4': meter('8/4', [4, 4, 4, 4, 4, 4, 4, 4]),
  '9/4': meter('9/4', [4, 4, 4, 4, 4, 4, 4, 4, 4]),
} satisfies Record<string, Meter>;

export type MeterId = keyof typeof METERS;

/** D düm, T tek, k light tek, S slap, r roll. The first line of a cycle is the bare usul, the others fill it. */
export const USUL = {
  duyek: { meter: '4/4', bars: ['D.T...T.D...T...', 'D.T.k.T.D.k.T.k.', 'D.Tkk.TkD.kkT.kk'] },
  ciftetelli: { meter: '4/4', bars: ['D..T..T.D.D.T...', 'D.kT.kT.D.D.T.kk', 'D.kTk.T.D.DkTkkk'] },
  sofyan: { meter: '4/4', bars: ['D.......T...T...', 'D...k.k.T...T.k.', 'D.k.k.k.T.k.T.kk'] },
  malfuf: { meter: '4/4', bars: ['D..T..T.D..T..T.', 'D.kT.kT.D.kT.kT.', 'DkkTkkTkDkkTkkTk'] },
  roman: { meter: '9/8', bars: ['D...T.D.T...D.T.T.', 'D.k.T.D.T.k.D.TkT.', 'D.kkT.D.TkkkD.TkTk'] },
  aksak: { meter: '9/8', bars: ['D...T...D...T.....', 'D.k.T.k.D.k.T.k.T.', 'D.k.TkkkD.k.TkT.kk'] },
  devriHindi: { meter: '7/8', bars: ['D.T.T.D...T...', 'D.T.T.D.k.T.k.', 'D.TkTkD.k.T.kk'] },
  laz: { meter: '7/8b', bars: ['D...T...D.T.T.', 'D.k.T.k.D.T.T.', 'D.kkT.kkD.TkTk'] },
  turkAksagi: { meter: '5/8', bars: ['D...T.....', 'D.k.T.k.T.', 'D.kkT.kkTk'] },
  curcuna: { meter: '10/8', bars: ['D...T.D...T...T.....', 'D.k.T.D.k.T.k.T.k.T.', 'D.kkT.D.k.TkkkT.kkTk'] },
  semai: { meter: '3/4', bars: ['D...T...T...', 'D.k.T.k.T.k.', 'D.kkT.k.T.kk'] },
  yurukSemai: { meter: '6/8', bars: ['D.T.T.D...T.', 'D.T.T.D.k.T.', 'D.TkT.D.k.Tk'] },
  maksum: { meter: '4/4', bars: ['D.T...T.D...T...', 'D.T.kkT.D.kkT.k.', 'D.TkkkTkD.kkTkTk'] },
  wahde: { meter: '4/4', bars: ['D.......T.......', 'D.....k.T...k.k.', 'D..kk.k.T..kk.kk'] },
  halay: { meter: '4/4', bars: ['D...D.T.D...T...', 'D..kD.T.D.k.T.k.', 'D.kkD.T.DkkkT.TT'] },
  zeybek: { meter: '9/4', bars: ['D.......T...T...D.......D...T...T...', 'D.....k.T...T.k.D.....k.D...T...T.k.', 'D...k.k.T.kkT.k.D...k.k.D.k.T.k.T.kk'] },
  agirDuyek: { meter: '8/4', bars: ['D...T.......T...D.......T.......', 'D...T...k...T.k.D...k...T...k.k.', 'D.k.T...k.k.T.k.D...k.k.T.k.k.kk'] },
  aksakSemai: { meter: '10/8', bars: ['D.....T...D.D.T.....', 'D...k.T.k.D.D.T...k.', 'D.k.k.T.k.D.D.T.k.kk'] },
} satisfies Record<string, { meter: MeterId; bars: readonly string[] }>;

export type UsulId = keyof typeof USUL;

/** First sixteenth of every beat. */
export function beatSteps(m: Meter): number[] {
  const out: number[] = [];
  let s = 0;
  for (const g of m.groups) {
    out.push(s);
    s += g;
  }
  return out;
}

/** 3 = downbeat, 2 = beat, 1 = eighth, 0 = in between. */
export function strength(m: Meter, step: number): number {
  const s = ((step % m.steps) + m.steps) % m.steps;
  if (s === 0) return 3;
  if (beatSteps(m).includes(s)) return 2;
  return s % 2 ? 0 : 1;
}
