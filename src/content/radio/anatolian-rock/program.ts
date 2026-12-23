/** Radyo Bozkır: Anatolian rock as if it were 1974. Electric bağlama, fuzz, combo organ, limping metres. */
import type { StationProgram } from '@kit/music/index.ts';
import { caravan } from './styles/caravan.ts';
import { limping } from './styles/limping.ts';
import { steppe } from './styles/steppe.ts';
import { jingle } from './jingle.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'anatolian-rock',
  styles: [caravan, limping, steppe],
  lexicon,
  links,
  slogans,
  jingle,
  gain: 4,
  master: { warmth: 0.4, wow: 0.12, air: 5, body: -2, lowpass: 12500 },
};
