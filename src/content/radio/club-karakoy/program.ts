/** Bodrum Kat FM: what a Karaköy cellar plays at three in the morning: techno, deep house and melodic house. */
import type { StationProgram } from '@kit/music/index.ts';
import { techno } from './techno.ts';
import { house } from './house.ts';
import { rooftop } from './rooftop.ts';
import { jingle } from './jingle.ts';
import { records } from './records.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'club-karakoy',
  styles: [techno, house, rooftop],
  records,
  share: 0.5,
  lexicon,
  links,
  slogans,
  jingle,
  gain: 6.4,
  master: { air: 2.5, body: -2, width: 1.35 },
};
