/** Fırtına FM: the eastern Black Sea. Kemençe in parallel fourths, tulum, davul and horon in seven. */
import type { StationProgram } from '@kit/music/index.ts';
import { horon } from './horon.ts';
import { tulum } from './tulum.ts';
import { atma } from './atma.ts';
import { jingle } from './jingle.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'black-sea-storm',
  styles: [horon, tulum, atma],
  lexicon,
  links,
  slogans,
  jingle,
  gain: 5.3,
  master: { warmth: 0.2, air: 2, body: -2 },
};
