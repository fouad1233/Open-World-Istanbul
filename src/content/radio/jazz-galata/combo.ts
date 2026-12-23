/** What a jazz combo does: a walking bass, a ride cymbal, a comping pianist, swung eighths, and changes in the makam. */
import { beatSteps, chords, chordTones, drums, type ChordSymbol, type MakamId, type Score, type Section, type SongBuilder, type Track } from '@kit/music/index.ts';

const c = (text: string): ChordSymbol[] => text.split(' ').map((w) => {
  const [, root, quality] = /^(\d+)(.+)$/.exec(w)!;
  return [Number(root), quality as ChordSymbol[1]];
});

/** Eight bars of the A part and eight of the bridge, built from each makam's own tones. */
export const CHANGES: Partial<Record<MakamId, { a: ChordSymbol[]; b: ChordSymbol[] }>> = {
  hicaz: { a: c('0dom7 1maj7 0dom7 10min7 0dom7 1maj7 10min7 0dom7'), b: c('5min7 5min7 10min7 10min7 1maj7 8maj7 10min7 0dom7') },
  nikriz: { a: c('0min 2dom7 0min 10maj7 0min 2dom7 10maj7 0min'), b: c('7min7 7min7 2dom7 2dom7 10maj7 10maj7 2dom7 2dom7') },
  nihavent: { a: c('0min9 8maj7 2dim 7dom7 0min9 5min7 7dom7 0min9'), b: c('5min7 10dom7 3maj7 8maj7 2dim 7dom7 0min7 7dom7') },
  rast: { a: c('0maj7 9min7 2min7 7dom7 0maj7 9min7 2min7 7dom7'), b: c('5maj7 4min7 2min7 0maj7 5maj7 4min7 2min7 7dom7') },
  karcigar: { a: c('0min7 5dom7 0min7 5dom7 10maj7 5dom7 10maj7 0min7'), b: c('10maj7 10maj7 5dom7 5dom7 3maj7 10maj7 5dom7 5dom7') },
};

/** Loads the changes: verse and solo share the A part, the bridge and the solo bridge the B part. */
export function setChanges(song: SongBuilder): void {
  const { a, b } = CHANGES[song.plan.makam.id]!;
  for (const kind of ['intro', 'verse', 'solo', 'inter', 'outro'] as const) song.loop(kind, a);
  for (const kind of ['bridge', 'chorus'] as const) song.loop(kind, b);
}

/** Four to the bar: root, a way up or down the chord, and a half step into the next root. */
export function walk(song: SongBuilder, track: Track, s: Section, low = 31): void {
  const rng = song.dice(`walk:${s.bar}`);
  const fold = (p: number): number => low + ((((p - low) % 12) + 12) % 12);
  const beats = beatSteps(song.plan.meter);
  for (let bar = 0; bar < s.bars; bar++) {
    const [at, quality] = song.chord(s, bar);
    const here = fold(song.key(s) + at);
    const next = fold(song.key(s) + song.chord(s, bar + 1)[0]);
    const [, third = 7, fifth = 12, seventh = 12] = chordTones(quality);
    const line = [here, ...rng.pick([[here + 2, here + third, here + fifth], [here + third, here + fifth, here + seventh], [here + fifth, here + third, here + 2], [here + 12, here + seventh, here + fifth]])];
    line[beats.length - 1] = next + (rng.chance(0.5) ? 1 : -1);
    for (const [i, step] of beats.entries()) track.notes.push({ t: song.time(s, bar * song.plan.meter.steps + step) + rng.range(0, 0.008), d: song.step * song.plan.meter.groups[i]! * 0.92, p: line[i] ?? here, v: i % 2 ? 0.82 : 0.72 });
  }
}

const COMPS = ['x.....x.........', '......x.......x.', '...x............', '..x.......x.....', 'x.........x.....', '................'];

/** The pianist's left hand: rootless sevenths, a different rhythm every bar. */
export function comp(song: SongBuilder, track: Track, s: Section, loud = 0.8): void {
  const rng = song.dice(`comp:${s.bar}`);
  const pattern = Array.from({ length: s.bars }, () => rng.pick(COMPS)).join('');
  chords(song, track, s, { pattern, centre: 60, count: 4, loud, loose: 0.01 });
}

/** Ride "ding, ding-a-ding", hi-hat on two and four, a feathered kick and a few remarks on the snare. */
export function ride(song: SongBuilder, track: Track, s: Section, loud = 1): void {
  drums(song, track, s, { ride: 'x...x.x.x...x.x.', hat: '....x.......x...', kickSoft: 'o...o...o...o...' }, { loud: 0.8 * loud, loose: 0.006 });
  const rng = song.dice(`snare:${s.bar}`);
  for (let bar = 0; bar < s.bars; bar++) {
    if (rng.chance(0.55)) track.notes.push({ t: song.time(s, bar * 16 + rng.pick([2, 6, 10, 14])), d: 0.1, p: 0, v: rng.range(0.2, 0.55) * loud, hit: 'snareSoft' });
  }
}

/** Moves every off-beat eighth back towards the triplet; `amount` 1 = full triplet feel. */
export function swingEighths(score: Score, bpm: number, amount: number): Score {
  const beat = 60 / bpm;
  for (const track of score.tracks) {
    for (const n of track.notes) {
      const frac = (((n.t / beat) % 1) + 1) % 1;
      if (frac > 0.4 && frac < 0.6) {
        n.t += (beat / 6) * amount;
        n.d = Math.max(0.05, n.d - (beat / 6) * amount);
      }
    }
    track.notes.sort((a, b) => a.t - b.t);
  }
  return score;
}
