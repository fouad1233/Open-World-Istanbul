/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'aases-death', title: 'Åse’nin Ölümü (Peer Gynt)', artist: 'Edvard Grieg (Musopen)', seconds: 269.19 },
  { file: 'borodin-nocturne', title: 'Noktürn (Yaylı Dörtlü No. 2)', artist: 'Aleksandr Borodin (Musopen)', seconds: 229.75 },
  { file: 'uskudara-gider-iken', title: 'Üsküdar’a Gider İken', artist: 'Turku, Nomads of the Silk Road', seconds: 189.91 },
  { file: 'steppes-of-central-asia', title: 'Orta Asya Bozkırlarında', artist: 'Aleksandr Borodin (Musopen)', seconds: 232.96 },
  { file: 'anitras-dance', title: 'Anitra’nın Dansı (Peer Gynt)', artist: 'Edvard Grieg (Musopen)', seconds: 237.37 },
  { file: 'mountain-king', title: 'Dağ Kralının Sarayında (Peer Gynt)', artist: 'Edvard Grieg (Musopen)', seconds: 152.03 },
  { file: 'morning-mood', title: 'Sabah (Peer Gynt)', artist: 'Edvard Grieg (Musopen)', seconds: 227.6 },
];

export const sign: Recording = { file: 'sign-classical-istanbul', title: 'Figaro’nun Düğünü, Uvertür', artist: 'Wolfgang Amadeus Mozart (Musopen)', seconds: 12.02 };

export const night: readonly Recording[] = [
  { file: 'iptila-yi-derd-i-ask', title: 'İptilâ-yı Derd-i Aşkın', artist: 'Karekin Proodian ve arkadaşları', seconds: 209.11 },
  { file: 'ciftetelli-gazel', title: 'Çiftetelli Gazel', artist: 'Kemanî Minas', seconds: 186.57 },
  { file: 'memo', title: 'Memo', artist: 'Kemanî Minas', seconds: 165.85 },
];
