/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'storia-di-archi', title: 'Storia di Archi', artist: 'Beat Mekanik (JMHBM)', seconds: 143.05 },
  { file: 'aases-death', title: 'Åse’nin Ölümü (Peer Gynt)', artist: 'Edvard Grieg (Musopen)', seconds: 269.19 },
  { file: 'borodin-nocturne', title: 'Noktürn (Yaylı Dörtlü No. 2)', artist: 'Aleksandr Borodin (Musopen)', seconds: 229.75 },
  { file: 'saza-niye-gelmedin', title: 'Saza Niye Gelmedin', artist: 'Turku, Nomads of the Silk Road', seconds: 180.32 },
  { file: 'eastern-thought', title: 'Eastern Thought', artist: 'Kevin MacLeod', seconds: 213.03 },
  { file: 'agri-dagindan-uctum', title: 'Ağrı Dağından Uçtum', artist: 'Turku, Nomads of the Silk Road', seconds: 243.67 },
];

export const sign: Recording = { file: 'sign-arabesque-heart', title: 'Wounded', artist: 'Kevin MacLeod', seconds: 11.65 };
