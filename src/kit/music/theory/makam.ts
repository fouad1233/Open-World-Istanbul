/**
 * Makam scales with their real intervals. A whole tone is 9 commas and an octave 53 (Arel-Ezgi-Uzdilek),
 * corrected to what players do where practice and theory differ (the second of uşşak is lower than written).
 */
export type MakamId = 'hicaz' | 'ussak' | 'huseyni' | 'rast' | 'nihavent' | 'kurdi' | 'segah' | 'karcigar' | 'nikriz' | 'saba' | 'mahur' | 'muhayyerKurdi';

export interface Makam {
  id: MakamId;
  name: string;
  /** Commas from each degree to the next; seven steps, 53 in total. */
  steps: readonly number[];
  /** Degree of the half cadence, 0-based: the second pole of every melody. */
  dominant: number;
  /** Where phrases begin and which way the whole melody travels. */
  path: 'rising' | 'falling' | 'both';
  /** Ends of phrases, as degrees; the last one rests on the tonic. */
  cadences: readonly (readonly number[])[];
  /** Same scale in twelve equal steps, for guitars and keyboards. */
  tempered: readonly number[];
  /** Chords per bar as `[semitones above the tonic, quality]`; four-bar loops. */
  loops: readonly (readonly ChordSymbol[])[];
}

export type Quality = 'min' | 'maj' | 'pow' | 'min7' | 'maj7' | 'dom7' | 'min9' | 'maj9' | 'sus2' | 'sus4' | 'dim' | 'six';
export type ChordSymbol = readonly [number, Quality];

const COMMA = 12 / 53;

const c = (text: string): ChordSymbol[] => text.split(' ').map((w) => {
  const [, root, quality] = /^(\d+)(.*)$/.exec(w)!;
  return [Number(root), (quality || 'maj') as Quality];
});

export const MAKAMS: Record<MakamId, Makam> = {
  hicaz: {
    id: 'hicaz', name: 'Hicaz', steps: [5.4, 11.2, 5.4, 9, 6, 7, 9], dominant: 3, path: 'both',
    cadences: [[3, 2, 1, 0], [2, 1, 2, 1, 0], [-1, 1, 0], [4, 3, 2, 1, 0]], tempered: [0, 1, 4, 5, 7, 8, 10],
    loops: [c('0 0 1 0'), c('0 1 10min 0'), c('5min 0 1 0'), c('0 5min 1 0'), c('0 8 1 0')],
  },
  ussak: {
    id: 'ussak', name: 'Uşşak', steps: [6.6, 6.4, 9, 9, 4, 9, 9], dominant: 3, path: 'rising',
    cadences: [[3, 2, 1, 0], [1, 2, 1, 0], [-1, 0, 1, 0], [2, 1, 0]], tempered: [0, 2, 3, 5, 7, 8, 10],
    loops: [c('0min 0min 10 0min'), c('0min 5min 10 0min'), c('0min 3 10 0min'), c('0pow 0pow 10pow 0pow')],
  },
  huseyni: {
    id: 'huseyni', name: 'Hüseyni', steps: [7, 6, 9, 9, 7.6, 5.4, 9], dominant: 4, path: 'both',
    cadences: [[4, 3, 2, 1, 0], [2, 1, 0], [3, 2, 1, 0, -1, 0], [2, 3, 1, 0]], tempered: [0, 2, 3, 5, 7, 9, 10],
    loops: [c('0min 0min 10 0min'), c('0min 5 10 0min'), c('0min 10 5 0min'), c('0min 3 5 10'), c('0pow 0pow 5pow 10pow')],
  },
  rast: {
    id: 'rast', name: 'Rast', steps: [9, 7.6, 5.4, 9, 9, 7.6, 5.4], dominant: 4, path: 'rising',
    cadences: [[4, 3, 2, 1, 0], [2, 1, 0], [-1, 0, 1, 0], [-3, -2, -1, 0]], tempered: [0, 2, 4, 5, 7, 9, 11],
    loops: [c('0 5 7 0'), c('0 9min 5 7'), c('0 2min 7 0'), c('0 0 5 7')],
  },
  nihavent: {
    id: 'nihavent', name: 'Nihavent', steps: [9, 4, 9, 9, 4, 9, 9], dominant: 4, path: 'both',
    cadences: [[4, 3, 2, 1, 0], [2, 1, 0], [1, 2, 1, 0], [-1, 1, 0]], tempered: [0, 2, 3, 5, 7, 8, 10],
    loops: [c('0min 8 3 10'), c('0min 5min 7 0min'), c('0min 5min 10 3'), c('0min 10 8 7'), c('8 10 0min 0min')],
  },
  kurdi: {
    id: 'kurdi', name: 'Kürdi', steps: [4, 9, 9, 9, 4, 9, 9], dominant: 3, path: 'both',
    cadences: [[3, 2, 1, 0], [2, 1, 0], [1, 2, 1, 0], [-1, 1, 0]], tempered: [0, 1, 3, 5, 7, 8, 10],
    loops: [c('0min 10min 8 0min'), c('5min 3 1 0min'), c('0min 8 10min 0min'), c('0min 1 10min 0min'), c('0min 3 8 1')],
  },
  muhayyerKurdi: {
    id: 'muhayyerKurdi', name: 'Muhayyer Kürdi', steps: [4, 9, 9, 9, 4, 9, 9], dominant: 4, path: 'falling',
    cadences: [[4, 3, 2, 1, 0], [3, 2, 1, 0], [2, 1, 0]], tempered: [0, 1, 3, 5, 7, 8, 10],
    loops: [c('0min 10 8 10'), c('5min 10 3 8'), c('0min 5min 1 0min'), c('8 10 0min 0min')],
  },
  segah: {
    id: 'segah', name: 'Segâh', steps: [6, 8.6, 8.4, 9, 5, 11, 5], dominant: 2, path: 'rising',
    cadences: [[2, 1, 0], [-1, 0], [1, 2, 1, 0, -1, 0], [3, 2, 1, 0]], tempered: [0, 1, 3, 5, 7, 8, 11],
    loops: [c('8 1 3 8'), c('8 8 1 8'), c('8 3 1 8')],
  },
  karcigar: {
    id: 'karcigar', name: 'Karcığar', steps: [6.8, 6.2, 9, 5.4, 11.2, 5.4, 9], dominant: 3, path: 'both',
    cadences: [[3, 2, 1, 0], [4, 3, 2, 1, 0], [2, 1, 0]], tempered: [0, 2, 3, 5, 6, 9, 10],
    loops: [c('0min 5 10 0min'), c('0pow 5pow 10pow 0pow'), c('0min 0min 5 0min')],
  },
  nikriz: {
    id: 'nikriz', name: 'Nikriz', steps: [9, 5.4, 11.2, 5.4, 9, 4, 9], dominant: 4, path: 'both',
    cadences: [[4, 3, 2, 1, 0], [2, 1, 0], [3, 2, 1, 0]], tempered: [0, 2, 3, 6, 7, 9, 10],
    loops: [c('0min 0min 2 0min'), c('0min 2 10 0min'), c('0pow 0pow 2pow 0pow')],
  },
  saba: {
    id: 'saba', name: 'Saba', steps: [7, 6, 5.4, 12.2, 5.4, 8, 9], dominant: 2, path: 'rising',
    cadences: [[3, 2, 1, 0], [2, 1, 0], [2, 3, 2, 1, 0]], tempered: [0, 2, 3, 4, 7, 8, 10],
    loops: [c('0min 0min 3 0min'), c('0pow 0pow 3pow 0pow')],
  },
  mahur: {
    id: 'mahur', name: 'Mahur', steps: [9, 9, 4, 9, 9, 9, 4], dominant: 4, path: 'falling',
    cadences: [[4, 3, 2, 1, 0], [2, 1, 0], [1, 2, 1, 0]], tempered: [0, 2, 4, 5, 7, 9, 11],
    loops: [c('0 9min 5 7'), c('0 5 0 7'), c('5 7 4min 9min'), c('0 7 9min 5')],
  },
};

const floorDiv = (a: number, b: number): number => Math.floor(a / b);

/** Semitones above the tonic of a scale degree (0 = tonic, 7 = octave, negative below). */
export function degreePitch(m: Makam, degree: number, tempered = false): number {
  const octave = floorDiv(degree, 7);
  const k = degree - octave * 7;
  if (tempered) return octave * 12 + m.tempered[k]!;
  let commas = 0;
  for (let i = 0; i < k; i++) commas += m.steps[i]!;
  return octave * 12 + commas * COMMA;
}

const SHAPES: Record<Quality, readonly number[]> = {
  min: [0, 3, 7], maj: [0, 4, 7], pow: [0, 7], min7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dom7: [0, 4, 7, 10], min9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14],
  sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6], six: [0, 4, 7, 9],
};

export const chordTones = (q: Quality): readonly number[] => SHAPES[q];

/** True when the degree sounds inside the chord (compared in equal temperament). */
export function inChord(m: Makam, degree: number, [root, quality]: ChordSymbol): boolean {
  const pc = (((degreePitch(m, degree, true) - root) % 12) + 12) % 12;
  return SHAPES[quality].some((x) => x % 12 === pc);
}

/** Jazz colours: thirds stacked further while they stay inside the scale. */
export function enrich(m: Makam, [root, quality]: ChordSymbol): ChordSymbol {
  const inScale = (x: number): boolean => m.tempered.includes((root + x) % 12);
  if (quality === 'min') return [root, inScale(10) ? (inScale(2) ? 'min9' : 'min7') : 'min'];
  if (quality === 'maj') return [root, inScale(11) ? (inScale(2) ? 'maj9' : 'maj7') : inScale(10) ? 'dom7' : 'six'];
  return [root, quality];
}
