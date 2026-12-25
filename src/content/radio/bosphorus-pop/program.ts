/** Simit FM: Turkish dance pop. Darbuka over a four-to-the-floor beat, answering strings, a chorus that lifts. */
import type { StationProgram } from '@kit/music/index.ts';
import { dance } from './styles/dance.ts';
import { oriental } from './styles/oriental.ts';
import { ballad } from './styles/ballad.ts';
import { roman } from './styles/roman.ts';
import { jingle } from './jingle.ts';
import { records } from './records.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'bosphorus-pop',
  styles: [dance, oriental, ballad, roman],
  records,
  share: 0.3,
  lexicon,
  links,
  slogans,
  jingle,
  gain: 4.5,
  master: { air: 4.5, body: -2 },
};
