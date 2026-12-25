/** Radyo Çeşme: türküler from the road. Solo bağlama, long laments and the dances of the regions. */
import type { StationProgram } from '@kit/music/index.ts';
import { turku } from './turku.ts';
import { uzunHava } from './uzun-hava.ts';
import { halay } from './halay.ts';
import { zeybek } from './zeybek.ts';
import { kasik } from './kasik.ts';
import { jingle } from './jingle.ts';
import { records } from './records.ts';
import { lexicon, links, slogans } from './words.ts';

export const program: StationProgram = {
  id: 'folk-road',
  styles: [turku, uzunHava, halay, zeybek, kasik],
  records,
  share: 0.4,
  lexicon,
  links,
  slogans,
  jingle,
  gain: 4.8,
  master: { warmth: 0.15, air: 3, body: -1.5 },
};
