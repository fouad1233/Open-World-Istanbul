/** Radyo Efkâr: arabesk. A string section that answers every sigh, darbuka, and a voice that will not let go. */
import type { StationProgram } from '@kit/music/index.ts';
import { sitem } from './sitem.ts';
import { oynak } from './oynak.ts';
import { jingle } from './jingle.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'arabesque-heart',
  styles: [sitem, oynak],
  lexicon,
  links,
  slogans,
  jingle,
  gain: 4,
  master: { warmth: 0.3, wow: 0.08, air: 4, body: -2, lowpass: 13500 },
};
