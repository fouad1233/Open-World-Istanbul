/** Radyo Dersaadet: Turkish art music. Peşrev, saz semaisi, şarkı and taksim, played without hurry. */
import type { StationProgram } from '@kit/music/index.ts';
import { pesrev } from './pesrev.ts';
import { semai } from './semai.ts';
import { sarki } from './sarki.ts';
import { taksim } from './taksim.ts';
import { jingle } from './jingle.ts';
import { records } from './records.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'classical-istanbul',
  styles: [pesrev, semai, sarki, taksim],
  records,
  share: 0.6,
  lexicon,
  links,
  slogans,
  jingle,
  gain: 5.4,
  master: { warmth: 0.12, air: 3, body: -2 },
};
