/** Haber 34: talk radio. Quiet recordings run under the talk; the desk writes the words here, for this hour. */
import { createStation } from '@kit/music/index.ts';
import type { RadioStation } from '@contracts';
import type { RadioScene } from '@contracts/ext/radio-scene.ts';
import type { StationVoice } from '@contracts/ext/radio.ts';
import { NewsDesk } from './desk.ts';
import { records, sign } from './records.ts';
import { links, slogans } from './words.ts';

const bed = createStation({
  id: 'news-34',
  name: 'Haber 34',
  frequency: '92.7',
  genre: { tr: 'Haber, trafik, hava', en: 'News, traffic, weather' },
  dj: { tr: 'Nevin Tokgöz', en: 'Nevin Tokgöz' },
  color: '#2f9fd8',
  records,
  sign,
  slogans,
  links,
  level: 0.3,
});

let scene: () => RadioScene | null = () => null;

export default {
  ...bed,
  watchScene(read) {
    scene = read;
  },
  start: (ctx, output, seed) => new NewsDesk(bed.start(ctx, output, seed) as StationVoice, () => scene(), seed),
} satisfies RadioStation;
