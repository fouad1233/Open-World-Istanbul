/** Gece Vapuru: music for the last ferry. Lo-fi beats, free improvisation, slow waltzes, always with the sea. */
import type { StationProgram } from '@kit/music/index.ts';
import { lofi } from './styles/lofi.ts';
import { taksim } from './styles/taksim.ts';
import { waltz } from './styles/waltz.ts';
import { jingle } from './jingle.ts';
import { records } from './records.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'night-ferry',
  styles: [lofi, taksim, waltz],
  records,
  share: 0.5,
  lexicon,
  links,
  slogans,
  jingle,
  gain: 7,
  master: { wow: 0.35, warmth: 0.25, air: 7, body: -2.5, lowpass: 12000 },
};
