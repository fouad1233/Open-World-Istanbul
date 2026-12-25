/** Kule FM: Turkish hip-hop. 808 and rattling hats, a bağlama phrase looped like a sample, a wordless flow on top. */
import type { StationProgram } from '@kit/music/index.ts';
import { trap } from './trap.ts';
import { boombap } from './boombap.ts';
import { drill } from './drill.ts';
import { jingle } from './jingle.ts';
import { records } from './records.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'rap-kule',
  styles: [trap, boombap, drill],
  records,
  share: 0.5,
  lexicon,
  links,
  slogans,
  jingle,
  gain: 8,
  master: { air: 3, body: -2, warmth: 0.15 },
};
