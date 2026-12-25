/** Dokuz Sekiz FM: a wedding that never ends. Clarinet, darbuka and davul in nine, belly dance in four, zurna for the bride. */
import type { StationProgram } from '@kit/music/index.ts';
import { oyun } from './oyun.ts';
import { ciftetelli } from './ciftetelli.ts';
import { gelin } from './gelin.ts';
import { jingle } from './jingle.ts';
import { records } from './records.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'roman-party',
  styles: [oyun, ciftetelli, gelin],
  records,
  share: 0.3,
  lexicon,
  links,
  slogans,
  jingle,
  gain: 4,
  master: { air: 3, body: -2, warmth: 0.1 },
};
