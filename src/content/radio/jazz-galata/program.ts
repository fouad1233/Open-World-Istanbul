/** Galata Caz: a small combo in a stone cellar under the tower: swing, ballads with brushes, and nines and sevens. */
import type { StationProgram } from '@kit/music/index.ts';
import { swing } from './swing.ts';
import { ballad } from './ballad.ts';
import { aksak } from './aksak.ts';
import { jingle } from './jingle.ts';
import { records } from './records.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'jazz-galata',
  styles: [swing, ballad, aksak],
  records,
  share: 0.65,
  lexicon,
  links,
  slogans,
  jingle,
  gain: 7.4,
  master: { air: 4, body: -1.5, warmth: 0.15, width: 1.3 },
};
