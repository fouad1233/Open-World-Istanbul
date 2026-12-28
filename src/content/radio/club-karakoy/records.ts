/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'flashy', title: 'Flashy', artist: 'Beat Mekanik (JMHBM)', seconds: 142.32 },
  { file: 'disco-high', title: 'Disco High', artist: 'UltraCat', seconds: 220.58 },
  { file: 'new-touch', title: 'New Touch', artist: 'Airglow', seconds: 227.45 },
  { file: 'retro-synths', title: 'Retro Synths', artist: 'HoliznaCC0', seconds: 222.62 },
  { file: 'drive-fast', title: 'Drive Fast', artist: 'Three Chain Links', seconds: 177.84 },
  { file: 'how-exciting', title: 'How Exciting', artist: 'Revolution Void', seconds: 247.35 },
];

export const sign: Recording = { file: 'sign-club-karakoy', title: 'Delorean Takes Flight', artist: 'John Bartmann', seconds: 12.04 };
