/**
 * Melodies. A theme is a few phrases that share one rhythm; each phrase walks through the makam towards its
 * cadence. Several candidates are written and the most singable one wins.
 */
import type { Rng } from '@contracts';
import { degreePitch, inChord, type ChordSymbol, type Makam } from '../theory/makam.ts';
import { beatSteps, strength, type Meter } from '../theory/rhythm.ts';

/** Position and length in sixteenths, pitch as a scale degree. */
export interface Tone {
  s: number;
  len: number;
  deg: number;
  v: number;
}

export interface ThemeOptions {
  meter: Meter;
  makam: Makam;
  bars: number;
  /** Chord of each bar; missing = drone. */
  chord(bar: number): ChordSymbol;
  /** 0 long notes .. 1 running sixteenths. */
  density: number;
  /** Middle of the range as a degree. */
  centre: number;
  /** Degrees from lowest to highest. */
  range: number;
  /** Letters = phrases, a repeated letter repeats the rhythm: `a a b c`. Lower-case `s` after a letter = sequence one step down. */
  pattern?: string;
  /** Silence at phrase ends, for breath and for answers: 0..1 of the last bar. */
  breath?: number;
  /** Notes pushed ahead of the beat. */
  syncopation?: number;
}

interface Rhythm {
  tones: Array<{ s: number; len: number }>;
}

const PATTERNS: Record<number, readonly string[]> = { 1: ['c'], 2: ['a c', 'a b'], 4: ['a a b c', 'a as a c', 'a b a c', 'a as ass c'] };

/** What fills one beat of four sixteenths; the density picks from left to right. */
const CELLS4 = ['....', 'x...', 'x...', '..x.', 'x.x.', 'x..x', 'x.x.', '.x.x', 'x.xx', 'xxx.', 'xxxx'];
const CELLS6 = ['......', 'x.....', 'x...x.', 'x.x...', 'x.x.x.', 'x..x..', 'x.x.xx', 'x.xxx.', 'xxxxxx'];

function rhythm(rng: Rng, o: ThemeOptions, bars: number, closing: boolean): Rhythm {
  const { meter } = o;
  const onsets: number[] = [];
  const total = bars * meter.steps;
  const beats = beatSteps(meter);
  for (let bar = 0; bar < bars; bar++) {
    const last = bar === bars - 1;
    for (const [i, beat] of beats.entries()) {
      const cells = meter.groups[i] === 6 ? CELLS6 : CELLS4;
      // Phrases relax towards their end.
      const thin = last ? (i / beats.length) * (closing ? 0.9 : 0.55) : 0;
      const at = (o.density * (0.75 + 0.5 * rng.next()) - thin * o.density) * (cells.length - 1);
      let cell = cells[Math.max(0, Math.min(cells.length - 1, Math.round(at)))]!;
      if (bar === 0 && i === 0 && cell[0] !== 'x' && rng.chance(0.7)) cell = `x${cell.slice(1)}`;
      if (last && closing && i >= Math.ceil(beats.length * (1 - (o.breath ?? 0.4)))) cell = '.'.repeat(cell.length);
      for (let k = 0; k < cell.length; k++) if (cell[k] === 'x') onsets.push(bar * meter.steps + beat + k);
    }
  }
  if (!onsets.length) onsets.push(0);
  if (o.syncopation) {
    for (let i = 1; i < onsets.length; i++) {
      const s = onsets[i]!;
      if (strength(meter, s) >= 2 && onsets[i - 1]! < s - 2 && rng.chance(o.syncopation)) onsets[i] = s - 2;
    }
  }
  const end = total - Math.round((o.breath ?? 0.25) * meter.steps * (closing ? 1 : 0.6));
  return {
    tones: onsets.map((s, i) => {
      const next = onsets[i + 1] ?? Math.max(s + 2, end);
      return { s, len: Math.max(1, Math.min(next - s, meter.steps)) };
    }),
  };
}

const STEP_WEIGHT = [0.16, 1, 0.36, 0.16, 0.12, 0.05];

/** Walks from `start` to `goal` over a given rhythm, leaning on chord tones at strong places. */
function walk(rng: Rng, o: ThemeOptions, r: Rhythm, offset: number, start: number, goal: number, arch: number): Tone[] {
  const low = o.centre - o.range / 2;
  const high = o.centre + o.range / 2;
  const n = r.tones.length;
  const out: Tone[] = [];
  let deg = start;
  let previous = 0;
  for (const [i, t] of r.tones.entries()) {
    const x = n > 1 ? i / (n - 1) : 1;
    const line = start + (goal - start) * x + arch * Math.sin(Math.PI * x);
    const strong = strength(o.meter, offset + t.s) >= 2 || t.len >= 4;
    const chord = o.chord(Math.floor((offset + t.s) / o.meter.steps));
    if (i === n - 1) deg = goal;
    else if (i > 0) {
      const weights: Record<string, number> = {};
      for (let d = -4; d <= 4; d++) {
        const c = deg + d;
        let w = STEP_WEIGHT[Math.abs(d)]! * 0.12 ** Math.max(0, low - c, c - high);
        w *= Math.exp(-(((c - line) / 1.8) ** 2));
        if (strong) w *= inChord(o.makam, c, chord) ? 1.6 : 0.25;
        // After a leap the line turns back.
        if (Math.abs(previous) >= 3 && Math.sign(d) === Math.sign(previous)) w *= 0.15;
        // Remaining notes must still reach the goal by steps.
        if (Math.abs(c - goal) > (n - 1 - i) * 2) w *= 0.02;
        weights[d] = w + 1e-6;
      }
      previous = Number(rng.weighted(weights));
      deg += previous;
    }
    out.push({ s: offset + t.s, len: t.len, deg, v: 0.62 + 0.09 * strength(o.meter, offset + t.s) + 0.06 * rng.next() });
  }
  return out;
}

/** Higher = more singable: small steps, one summit, some variety, no hopping around. */
function judge(tones: readonly Tone[], o: ThemeOptions): number {
  const degs = tones.map((t) => t.deg);
  const top = Math.max(...degs);
  let score = 0;
  let turns = 0;
  for (let i = 1; i < degs.length; i++) {
    const d = degs[i]! - degs[i - 1]!;
    if (Math.abs(d) === 1) score += 1;
    if (Math.abs(d) > 3) score -= 0.8;
    if (d === 0 && degs[i - 2] === degs[i]) score -= 0.8;
    if (i > 1 && Math.sign(d) !== Math.sign(degs[i - 1]! - degs[i - 2]!)) turns++;
    const gap = degreePitch(o.makam, degs[i]!, true) - degreePitch(o.makam, degs[i - 1]!, true);
    if (Math.abs(gap) === 6) score -= 1.5;
  }
  score /= Math.max(1, degs.length);
  score -= Math.abs(turns / degs.length - 0.4) * 0.8;
  score += Math.min(6, new Set(degs).size) * 0.09;
  if (degs.filter((d) => d === top).length <= 2) score += 0.2;
  return score;
}

const mod7 = (d: number): number => ((d % 7) + 7) % 7;
/** The octave of a scale degree that lies closest to `near`. */
export const nearestDegree = (deg: number, near: number): number => mod7(deg) + 7 * Math.round((near - mod7(deg)) / 7);

export function composeTheme(rng: Rng, o: ThemeOptions): Tone[] {
  const parts = Math.min(4, Math.max(1, o.bars >= 8 ? 4 : o.bars >= 4 ? 4 : o.bars));
  const pattern = (o.pattern ?? rng.pick(PATTERNS[parts] ?? PATTERNS[4]!)).split(' ');
  const size = o.bars / pattern.length;
  let best: Tone[] = [];
  let bestScore = -Infinity;
  for (let attempt = 0; attempt < 14; attempt++) {
    const dice = rng.fork(attempt);
    const rhythms = new Map<string, Rhythm>();
    const theme: Tone[] = [];
    const first = new Map<string, Tone[]>();
    const rising = o.makam.path === 'rising' || (o.makam.path === 'both' && dice.chance(0.5));
    let at = nearestDegree(rising ? dice.pick([0, 1, 2]) : dice.pick([4, 5, 7]), o.centre + (rising ? -o.range / 4 : o.range / 4));
    for (const [i, word] of pattern.entries()) {
      const letter = word[0]!;
      const closing = i === pattern.length - 1;
      const half = i === Math.floor(pattern.length / 2) - 1;
      const offset = i * size * o.meter.steps;
      let r = rhythms.get(letter);
      if (!r) rhythms.set(letter, (r = rhythm(dice, o, size, closing || half)));
      const earlier = first.get(letter);
      const shift = word.length - 1;
      if (earlier && (shift > 0 || dice.chance(0.55))) {
        // The motif returns: literally, or one step lower as a sequence; the end leans on the new chord.
        const from = earlier[0]!.s;
        const copy = earlier.map((t) => ({ ...t, s: offset + t.s - from + (from % (size * o.meter.steps)), deg: t.deg - shift }));
        const end = copy[copy.length - 1]!;
        const chord = o.chord(Math.floor(end.s / o.meter.steps));
        if (!inChord(o.makam, end.deg, chord)) end.deg += inChord(o.makam, end.deg - 1, chord) ? -1 : inChord(o.makam, end.deg + 1, chord) ? 1 : 0;
        theme.push(...copy);
        at = end.deg;
        continue;
      }
      const goal = nearestDegree(closing ? 0 : half ? o.makam.dominant : dice.pick([1, 2, o.makam.dominant, 4]), closing ? at - 1.5 : (at + o.centre) / 2 + dice.pick([-1, 0, 1]));
      const tones = walk(dice, o, r, offset, at, goal, dice.range(-1, 2.4));
      if (closing) cadence(dice, o, tones);
      theme.push(...tones);
      if (!earlier) first.set(letter, tones);
      at = tones[tones.length - 1]!.deg + dice.pick([-1, 0, 1, 2]);
    }
    const score = judge(theme, o) + dice.next() * 0.12;
    if (score > bestScore) {
      best = theme;
      bestScore = score;
    }
  }
  return best;
}

/** Bends the last notes into one of the makam's own closing formulas. */
function cadence(rng: Rng, o: ThemeOptions, tones: Tone[]): void {
  const base = tones[tones.length - 1]!.deg;
  // A formula that the line can slide into; a leap up to its first tone would sound like a mistake.
  const leap = (f: readonly number[]): number => Math.abs((tones[tones.length - 1 - f.length]?.deg ?? base + f[0]!) - base - f[0]!);
  const near = o.makam.cadences.filter((f) => leap(f) <= 3);
  const formula = near.length ? rng.pick(near) : [...o.makam.cadences].sort((a, b) => leap(a) - leap(b))[0]!;
  const n = Math.min(formula.length, Math.max(1, tones.length - 1));
  for (let k = 1; k <= n; k++) tones[tones.length - k]!.deg = base + formula[formula.length - k]!;
}

/** Answers in the holes of a melody: short runs that lead to the next entry. */
export function composeAnswers(rng: Rng, o: ThemeOptions, tune: readonly Tone[], minGap: number, chance: number): Tone[] {
  const out: Tone[] = [];
  const total = o.bars * o.meter.steps;
  for (let i = 0; i < tune.length; i++) {
    const t = tune[i]!;
    const free = t.s + Math.min(t.len, 4);
    const next = tune[i + 1]?.s ?? total;
    if (next - free < minGap || !rng.chance(chance)) continue;
    const pace = rng.chance(0.65) ? 1 : 2;
    const count = Math.min(rng.int(4, 8), Math.floor((next - free) / pace));
    const start = next - count * pace;
    const target = nearestDegree((tune[i + 1]?.deg ?? 0) + rng.pick([0, 2, 4]), o.centre);
    const up = rng.chance(0.55) ? -1 : 1;
    for (let k = 0; k < count; k++) {
      const turn = k === count - 2 && rng.chance(0.4) ? 2 : 0;
      out.push({ s: start + k * pace, len: pace, deg: target + up * (count - 1 - k - turn), v: 0.6 + (0.25 * k) / count });
    }
  }
  return out;
}
