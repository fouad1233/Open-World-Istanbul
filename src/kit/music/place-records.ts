/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from './programme.ts';

export const PLACE_RECORDS = {
  fasil: [
    { file: 'saza-niye-gelmedin', title: 'Saza Niye Gelmedin', artist: 'Turku, Nomads of the Silk Road', seconds: 180.32 },
    { file: 'uskudara-gider-iken', title: 'Üsküdar’a Gider İken', artist: 'Turku, Nomads of the Silk Road', seconds: 189.91 },
    { file: 'ah-bir-atas-ver', title: 'Ah Bir Ataş Ver', artist: 'Turku, Nomads of the Silk Road', seconds: 168.54 },
  ],
  gramophone: [
    { file: 'iptila-yi-derd-i-ask', title: 'İptilâ-yı Derd-i Aşkın', artist: 'Karekin Proodian ve arkadaşları', seconds: 209.11 },
    { file: 'ciftetelli-gazel', title: 'Çiftetelli Gazel', artist: 'Kemanî Minas', seconds: 186.57 },
    { file: 'memo', title: 'Memo', artist: 'Kemanî Minas', seconds: 165.85 },
  ],
  oud: [
    { file: 'variations-on-a-kurdish-theme', title: 'Variations On A Kurdish Theme', artist: 'Turku, Nomads of the Silk Road', seconds: 170.61 },
  ],
  'street-band': [
    { file: 'misket', title: 'Misket', artist: 'Turku, Nomads of the Silk Road', seconds: 222.62 },
    { file: 'harmandali', title: 'Harmandalı', artist: 'Turku, Nomads of the Silk Road', seconds: 115.28 },
  ],
  wedding: [
    { file: 'rampi-rampi', title: 'Rampi Rampi', artist: 'Turku, Nomads of the Silk Road', seconds: 234.84 },
    { file: 'drum-solo', title: 'Drum Solo', artist: 'Turku, Nomads of the Silk Road', seconds: 153.23 },
  ],
} satisfies Record<string, readonly Recording[]>;
