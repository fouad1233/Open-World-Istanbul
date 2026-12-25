/** Haber 34: quiet music beds under the talk, and station idents between the segments. */
import type { StationProgram } from '@kit/music/index.ts';
import { agenda, road, sky } from './beds.ts';
import { jingle } from './jingle.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'news-34',
  styles: [agenda, road, sky],
  lexicon,
  links,
  slogans,
  jingle,
  gain: 9,
  master: { air: 1.5, body: -2 },
};
